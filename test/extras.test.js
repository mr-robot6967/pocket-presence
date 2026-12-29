const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { buildActivity, createBridge } = require('../src/server');
const { loadConfig } = require('../src/config');

async function setup(t, extra = {}) {
  const sent = [];
  const client = new EventEmitter();
  client.user = { username: 'tester', setActivity: async (a) => sent.push(a), clearActivity: async () => sent.push(null) };
  client.login = async () => queueMicrotask(() => client.emit('ready'));
  const config = { gameName: 'Test Game', clientId: 'x', sharedSecret: 'tok', modes: ['Ranked', 'Zombies'], squadMax: 5, ...extra };
  const bridge = createBridge({ config, discordClient: client });
  await bridge.connect();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => bridge.server.listen(0, r));
  t.after(() => bridge.server.close());
  const base = `http://127.0.0.1:${bridge.server.address().port}`;
  const post = (path, params = {}) => fetch(`${base}${path}?${new URLSearchParams({ ...params, token: 'tok' })}`, { method: 'POST' });
  return { sent, client, base, post };
}

test('config parses modes, buttons and squad size, and rejects bad buttons', () => {
  const env = { GAME_NAME: 'G', DISCORD_APP_CLIENT_ID: '1', SHARED_SECRET: 's' };
  const c = loadConfig({ ...env, MODES: 'A, B ,', BUTTONS: 'Site|https://example.com', SQUAD_MAX: '5' });
  assert.deepEqual(c.modes, ['A', 'B']);
  assert.deepEqual(c.buttons, [{ label: 'Site', url: 'https://example.com' }]);
  assert.equal(c.squadMax, 5);
  assert.throws(() => loadConfig({ ...env, BUTTONS: 'Bad|javascript:alert(1)' }), /Bad BUTTONS/);
  assert.throws(() => loadConfig({ ...env, BUTTONS: 'a|https://a.co;b|https://b.co;c|https://c.co' }), /at most two/);
});

test('without a chosen mode the card claims nothing about the match', () => {
  const a = buildActivity({ gameName: 'G', squadMax: 5 });
  assert.equal(a.details, 'In-Game');
  assert.equal(a.partySize, undefined);
});

test('changing mode or squad keeps the timer and the other choice', async (t) => {
  const { sent, post } = await setup(t);
  await post('/start', { mode: 'Ranked' });
  await post('/start', { squad: 3 });
  await post('/start');
  assert.deepEqual(sent.map((a) => a.details), ['Ranked', 'Ranked', 'Ranked']);
  assert.equal(sent[2].partySize, 3);
  assert.equal(sent[0].startTimestamp, sent[2].startTimestamp);
  await post('/start', { squad: 0 });
  assert.equal(sent[3].partySize, undefined);
});

test('unknown modes and impossible squad sizes are refused', async (t) => {
  const { sent, post } = await setup(t);
  assert.equal((await post('/start', { mode: 'Nope' })).status, 400);
  for (const squad of ['6', '-1', '1.5', 'x']) assert.equal((await post('/start', { squad })).status, 400);
  assert.equal(sent.length, 0);
});

test('presence comes back after Discord restarts, but not after a stop', async (t) => {
  const { sent, client, post } = await setup(t);
  await post('/start', { mode: 'Zombies' });
  client.emit('ready');
  assert.equal(sent.length, 2);
  assert.equal(sent[1].startTimestamp, sent[0].startTimestamp);
  await post('/stop');
  client.emit('ready');
  assert.equal(sent.length, 3);
});

test('a forgotten session clears itself', async (t) => {
  const { sent, post } = await setup(t, { maxHours: 0.05 / 3600 });
  await post('/start');
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(sent.at(-1), null);
});

test('the page is public but holds no secret, and status needs the token', async (t) => {
  const { base } = await setup(t);
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.equal((await page.text()).includes('tok"'), false);
  assert.equal((await fetch(`${base}/status`)).status, 403);
  const s = await (await fetch(`${base}/status?token=tok`)).json();
  assert.equal(s.playing, false);
  assert.deepEqual(s.modes, ['Ranked', 'Zombies']);
});

test('the match and rank show on the card, and a new mode drops the old match', async (t) => {
  const { sent, post } = await setup(t);
  await post('/start', { mode: 'Ranked', detail: 'Hardpoint on Raid', note: 'Pro II\n' });
  assert.equal(sent[0].details, 'Ranked: Hardpoint on Raid');
  assert.equal(sent[0].state, 'Pro II');
  await post('/start', { mode: 'Zombies' });
  assert.equal(sent[1].details, 'Zombies');
});

test('without a modes list or squad limit, a phone app can still send its own', async (t) => {
  const { sent, post } = await setup(t, { modes: undefined, squadMax: undefined });
  const r = await post('/start', { mode: 'MP Ranked', squad: 3, detail: 'Hardpoint on Raid', note: 'Elite IV' });
  assert.equal(r.status, 200);
  assert.equal(sent.at(-1).details, 'MP Ranked: Hardpoint on Raid');
  assert.equal(sent.at(-1).state, 'Elite IV');
  assert.equal(sent.at(-1).partySize, undefined);
});
