const http = require('http');
const crypto = require('crypto');
const { controlPage } = require('./page');

function timingSafeTokenMatch(supplied, secret) {
  if (typeof supplied !== 'string' || typeof secret !== 'string') return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function buildActivity({ gameName, iconKey, buttons, squadMax }, { mode, squad, detail, note, startedAt } = {}) {
  const activity = {
    // The trigger only knows the app is open, so the default must not claim
    // a match state. A mode or squad size appears only when the player picks
    // it on the control page.
    details: [mode || 'In-Game', detail].filter(Boolean).join(': ').slice(0, 128),
    state: note || gameName,
    startTimestamp: startedAt || new Date(),
    instance: false,
  };
  if (iconKey) {
    activity.largeImageKey = iconKey;
    activity.largeImageText = gameName;
  }
  if (buttons?.length) activity.buttons = buttons;
  if (squad && squadMax) {
    activity.state = note || (squad < squadMax ? 'Squad has room' : 'Squad is full');
    activity.partyId = 'pocket-presence-squad';
    activity.partySize = squad;
    activity.partyMax = squadMax;
  }
  return activity;
}

// Generalized from the CODM-specific bridge that's already running in
// production on real hardware (Portfolio repo's scripts/codm-rpc/server.js)
// — same shared-secret check, same reconnect handling, only the activity
// payload and identifiers are now config-driven instead of hardcoded.
function createBridge({ config, discordClient }) {
  let discordReady = false;
  let reconnectTimer = null;
  let session = null; // { mode, squad, startedAt } while playing
  let autoStopTimer = null;
  const maxMs = (config.maxHours ?? 6) * 3600_000;

  function scheduleReconnect(delayMs) {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delayMs);
  }

  async function connect() {
    try {
      await discordClient.login();
    } catch (err) {
      discordReady = false;
      console.log(`Discord not reachable yet (is the desktop app open?): ${err.message}. Retrying in 10s...`);
      scheduleReconnect(10_000);
    }
  }

  discordClient.on('ready', () => {
    discordReady = true;
    console.log(`Connected to Discord as ${discordClient.user?.username ?? 'unknown user'}.`);
    // Discord forgets the status when it restarts, so put it back.
    if (session) {
      pushActivity().catch((err) => console.error('Could not restore presence:', err.message));
    }
  });

  // Event name for a dropped connection isn't confirmed for every version
  // of @xhayper/discord-rpc — listening broadly rather than assuming one.
  for (const eventName of ['disconnected', 'close', 'error']) {
    discordClient.on(eventName, (err) => {
      if (discordReady) {
        console.log(`Lost connection to Discord (${eventName}${err ? `: ${err.message ?? err}` : ''}). Reconnecting...`);
      }
      discordReady = false;
      scheduleReconnect(5_000);
    });
  }

  async function pushActivity() {
    const activity = buildActivity(config, session);
    const setter = discordClient.user?.setActivity?.bind(discordClient.user) ?? discordClient.setActivity?.bind(discordClient);
    if (!setter) throw new Error('No setActivity method found on this discord-rpc client version.');
    await setter(activity);
  }

  // Changing mode or squad keeps the original start time, so the timer on
  // Discord carries on instead of jumping back to zero.
  async function setPlaying({ mode, squad, detail, note } = {}) {
    const previous = session;
    session = {
      mode: mode ?? previous?.mode,
      squad: squad ?? previous?.squad,
      // A new mode without its own detail must not keep the last match's name.
      detail: detail ?? (mode && mode !== previous?.mode ? undefined : previous?.detail),
      note: note ?? previous?.note,
      startedAt: previous?.startedAt ?? new Date(),
    };
    try {
      await pushActivity();
    } catch (err) {
      session = previous;
      throw err;
    }
    // Safety net for a missed "game closed" signal.
    clearTimeout(autoStopTimer);
    autoStopTimer = setTimeout(() => {
      console.log('No update for a long time, clearing presence.');
      clearPlaying().catch((err) => console.error('Auto-clear failed:', err.message));
    }, maxMs);
    autoStopTimer.unref();
  }

  async function clearPlaying() {
    const clearer = discordClient.user?.clearActivity?.bind(discordClient.user) ?? discordClient.clearActivity?.bind(discordClient);
    if (!clearer) throw new Error('No clearActivity method found on this discord-rpc client version.');
    await clearer();
    clearTimeout(autoStopTimer);
    session = null;
  }

  const server = http.createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host}`);
    } catch {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }

    // The page itself holds nothing private. It reads the token from the part
    // of the address after "#", which browsers never send to a server.
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer',
      });
      res.end(controlPage());
      return;
    }

    if (!timingSafeTokenMatch(url.searchParams.get('token'), config.sharedSecret)) {
      res.writeHead(403);
      res.end('Forbidden — missing or incorrect token');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      if (discordReady) {
        res.writeHead(200);
        res.end('ready');
      } else {
        res.writeHead(503);
        res.end('not ready — Discord desktop not connected');
      }
      return;
    }

    if (req.method === 'GET' && url.pathname === '/status') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({
        gameName: config.gameName,
        ready: discordReady,
        modes: config.modes ?? [],
        squadMax: config.squadMax ?? 0,
        playing: Boolean(session),
        mode: session?.mode ?? null,
        squad: session?.squad ?? null,
        detail: session?.detail || null,
        note: session?.note || null,
        startedAt: session?.startedAt ?? null,
      }));
      return;
    }

    if (req.method !== 'POST') {
      res.writeHead(405);
      res.end('Method not allowed — use POST');
      return;
    }

    if (!discordReady) {
      res.writeHead(503);
      res.end('Not connected to Discord yet — is the desktop app open?');
      return;
    }

    try {
      if (url.pathname === '/start') {
        // Free text from the phone, such as the map or the player's rank.
        const text = (name) => url.searchParams.get(name)?.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 100);
        const mode = text('mode') || undefined;
        // Without a SQUAD_MAX there is nothing to show, so the size is ignored.
        const squadParam = config.squadMax ? url.searchParams.get('squad') : null;
        const squad = squadParam === null ? undefined : Number(squadParam);
        // A MODES list limits the choices. Without one, the phone names its own.
        if (mode !== undefined && config.modes && !config.modes.includes(mode)) {
          res.writeHead(400);
          res.end('Unknown mode');
          return;
        }
        // squad=0 hides the squad size again.
        if (squad !== undefined && !(Number.isInteger(squad) && squad >= 0 && squad <= config.squadMax)) {
          res.writeHead(400);
          res.end('Bad squad size');
          return;
        }
        await setPlaying({ mode, squad, detail: text('detail'), note: text('note') });
        console.log(`${config.gameName} started — Discord presence set.`);
        res.writeHead(200);
        res.end('ok');
        return;
      }

      if (url.pathname === '/stop') {
        await clearPlaying();
        console.log(`${config.gameName} stopped — Discord presence cleared.`);
        res.writeHead(200);
        res.end('ok');
        return;
      }

      res.writeHead(404);
      res.end('Not found — use /start or /stop');
    } catch (err) {
      console.error('Failed to update Discord presence:', err);
      res.writeHead(500);
      res.end('Failed to update Discord presence — see server logs');
    }
  });

  async function shutdown() {
    if (session) {
      try {
        await clearPlaying();
      } catch {
        // best-effort — the process is exiting regardless
      }
    }
  }

  return {
    server,
    connect,
    shutdown,
    isReady: () => discordReady,
  };
}

module.exports = { timingSafeTokenMatch, buildActivity, createBridge };

if (require.main === module) {
  // Resolve .env relative to the project root, not the cwd — Windows'
  // schtasks.exe has no way to set a working directory, so the service
  // otherwise starts in %windir%\system32 and never finds .env.
  require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
  const { Client } = require('@xhayper/discord-rpc');
  const { loadConfig } = require('./config');

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const discordClient = new Client({ clientId: config.clientId });
  const bridge = createBridge({ config, discordClient });

  bridge.server.listen(config.port, () => {
    console.log(`${config.gameName} presence bridge listening on http://0.0.0.0:${config.port}`);
    console.log(`Point your phone automation at http://<this-machine's-IP>:${config.port}/start and /stop, with ?token=<SHARED_SECRET>.`);
  });

  bridge.connect();

  // launchctl bootout and systemctl --user stop both send SIGTERM, so the
  // presence-clearing shutdown path has to handle it as well as SIGINT.
  async function handleShutdownSignal() {
    await bridge.shutdown();
    process.exit(0);
  }

  process.on('SIGINT', handleShutdownSignal);
  process.on('SIGTERM', handleShutdownSignal);
}
