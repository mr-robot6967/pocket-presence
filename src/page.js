// Phone-sized remote for the bridge. Built from /status, so it holds no
// game-specific text and no secret.
function controlPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0d0d0f">
<title>PocketPresence</title>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body { margin: 0; min-height: 100dvh; background: #0d0d0f; color: #f4f4f5; font: 17px/1.4 system-ui, sans-serif;
    padding: max(28px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom)); }
  main { max-width: 460px; margin: 0 auto; display: grid; gap: 26px; }
  h1 { font-size: 26px; margin: 0; } h2 { font-size: 14px; font-weight: 600; color: #a1a1aa; margin: 0 0 10px; }
  #state { color: #a1a1aa; margin: 4px 0 0; min-height: 1.4em; font-variant-numeric: tabular-nums; }
  #state.on { color: #4ade80; } #state.bad { color: #f87171; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  #squad { display: flex; gap: 8px; } #squad button { flex: 1; padding: 0; }
  button { min-height: 58px; border: 0; border-radius: 14px; background: #232327; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
  button:active { opacity: .7; } button[aria-pressed=true] { background: #f4f4f5; color: #0d0d0f; }
  button:focus-visible { outline: 3px solid #60a5fa; outline-offset: 2px; }
  #stop { background: #7f1d1d; } #stop:disabled { opacity: .35; } [hidden] { display: none !important; }
</style>
</head>
<body>
<main>
  <header><h1 id="game">PocketPresence</h1><p id="state" role="status">Connecting...</p></header>
  <section><h2>What are you playing?</h2><div class="grid" id="modes"></div></section>
  <section id="squadBox" hidden><h2>People in your squad</h2><div id="squad"></div></section>
  <button id="stop" disabled>Stop showing</button>
</main>
<script>
  const $ = (id) => document.getElementById(id);
  if (location.hash.length > 1) localStorage.setItem('token', location.hash.slice(1));
  const token = localStorage.getItem('token') || '';
  let s = null, built = false;
  const call = (path, params = {}, method = 'POST') =>
    fetch(path + '?' + new URLSearchParams({ ...params, token }), { method });
  function fail(text) { $('state').textContent = text; $('state').className = 'bad'; }
  async function act(path, params) {
    try {
      const r = await call(path, params);
      if (!r.ok) return fail(await r.text());
      await refresh();
    } catch { fail('Cannot reach your computer. Same Wi-Fi?'); }
  }
  function button(parent, label, pressed, onclick) {
    const b = document.createElement('button');
    b.textContent = label; b.onclick = onclick; b.isPressed = pressed; parent.append(b);
  }
  function build() {
    built = true;
    document.title = $('game').textContent = s.gameName;
    if (!s.modes.length) button($('modes'), 'Playing', () => s.playing, () => act('/start'));
    for (const m of s.modes) button($('modes'), m, () => s.playing && s.mode === m, () => act('/start', { mode: m }));
    $('squadBox').hidden = s.squadMax < 2;
    if (s.squadMax > 1) {
      button($('squad'), 'Hide', () => !s.squad, () => act('/start', { squad: 0 }));
      for (let n = 1; n <= s.squadMax; n++) button($('squad'), String(n), () => s.squad === n, () => act('/start', { squad: n }));
    }
    $('stop').onclick = () => act('/stop');
  }
  function clock() {
    if (!s) return;
    const el = $('state');
    if (!s.ready) return fail('Discord is not open on your computer');
    el.className = s.playing ? 'on' : '';
    const t = Math.max(0, Math.floor((Date.now() - new Date(s.startedAt)) / 1000));
    const mm = String(Math.floor(t / 60) % 60).padStart(2, '0'), ss = String(t % 60).padStart(2, '0');
    el.textContent = s.playing ? 'Showing on Discord for ' + Math.floor(t / 3600) + ':' + mm + ':' + ss : 'Not showing';
  }
  async function refresh() {
    try {
      const r = await call('/status', {}, 'GET');
      if (r.status === 403) { s = null; return fail('This link is out of date. Scan the code again.'); }
      s = await r.json();
      if (!built) build();
      document.querySelectorAll('button').forEach((b) => b.isPressed && b.setAttribute('aria-pressed', b.isPressed()));
      $('stop').disabled = !s.playing;
      clock();
    } catch { s = null; fail('Cannot reach your computer. Same Wi-Fi?'); }
  }
  refresh(); setInterval(refresh, 10000); setInterval(clock, 1000);
</script>
</body>
</html>`;
}

module.exports = { controlPage };
