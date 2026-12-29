// "Multiplayer, Ranked" -> ['Multiplayer', 'Ranked']
function parseModes(raw) {
  return (raw || '').split(',').map((m) => m.trim()).filter(Boolean);
}

// "Label|https://url; Label|https://url" -> Discord buttons (it allows two,
// with labels of up to 32 characters).
function parseButtons(raw) {
  const buttons = (raw || '').split(';').map((b) => b.trim()).filter(Boolean).map((b) => {
    const [label, url] = b.split('|').map((part) => part.trim());
    if (!label || label.length > 32 || !/^https?:\/\//.test(url || '')) {
      throw new Error(`Bad BUTTONS entry "${b}". Use: Label|https://example.com`);
    }
    return { label, url };
  });
  if (buttons.length > 2) throw new Error('BUTTONS allows at most two buttons.');
  return buttons;
}

function loadConfig(env = process.env) {
  const gameName = env.GAME_NAME;
  const clientId = env.DISCORD_APP_CLIENT_ID;
  const sharedSecret = env.SHARED_SECRET;
  const iconKey = env.ICON_KEY || undefined;
  const port = Number(env.PORT) || 39393;

  const missing = [];
  if (!gameName) missing.push('GAME_NAME');
  if (!clientId) missing.push('DISCORD_APP_CLIENT_ID');
  if (!sharedSecret) missing.push('SHARED_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required config: ${missing.join(', ')}. Run "node bin/setup.js" or copy config.example.env to .env and fill it in.`
    );
  }

  const config = { gameName, clientId, sharedSecret, iconKey, port };
  const modes = parseModes(env.MODES);
  const buttons = parseButtons(env.BUTTONS);
  if (modes.length) config.modes = modes;
  if (buttons.length) config.buttons = buttons;
  if (Number(env.SQUAD_MAX) > 1) config.squadMax = Number(env.SQUAD_MAX);
  if (Number(env.MAX_HOURS) > 0) config.maxHours = Number(env.MAX_HOURS);
  return config;
}

module.exports = { loadConfig };
