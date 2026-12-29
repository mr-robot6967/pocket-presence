import { expect, test } from 'vitest';
import { contrast, makeTheme, toHex, toHsl } from '../src/lib/theme';
import { byMode, clock, duration, groups, lastSession, nameIdeas, records, shotTime, sum, week, type Match } from '../src/lib/stats';

const line = (text: string, x: number, y: number, w = 100, h = 20) => ({ text, x, y, w, h });

test('colours survive a round trip', () => { for (const c of ['#ff8800', '#123456', '#7f7f7f']) expect(toHex(toHsl(c))).toBe(c); });
test('the theme follows the icon', () => {
  const red = makeTheme([{ hex: '#101010', weight: 700 }, { hex: '#d02020', weight: 300 }]);
  const blue = makeTheme([{ hex: '#101010', weight: 700 }, { hex: '#2040d0', weight: 300 }]);
  expect(red.accent).not.toBe(blue.accent);
  expect(toHsl(blue.accent)[0]).toBeGreaterThan(200);
});
test('text stays readable for every hue, and for a black and white icon', () => {
  const themes = Array.from({ length: 36 }, (_, i) => makeTheme([{ hex: toHex([i * 10, 0.9, 0.4]), weight: 1 }]));
  for (const t of [...themes, makeTheme(), makeTheme([{ hex: '#000000', weight: 1 }, { hex: '#ffffff', weight: 1 }])]) {
    expect(contrast(t.text, t.raised)).toBeGreaterThan(7);
    expect(contrast(t.dim, t.raised)).toBeGreaterThan(4.5);
    expect(contrast(t.accent, t.bg)).toBeGreaterThan(4.5);
    expect(contrast(t.onAccent, t.accent)).toBeGreaterThan(4.5);
  }
});
test('a session past midnight is split between days', () => {
  const now = +new Date(2026, 11, 29, 12), mid = +new Date(2026, 11, 29);
  const w = week([{ start: mid - 30 * 60e3, end: mid + 60 * 60e3, mode: 'Ranked' }], now);
  expect(w.slice(-2).map((d) => d.ms / 60e3)).toEqual([30, 60]);
  expect(byMode([{ start: mid, end: mid + 5, mode: null }], 0)).toEqual([{ mode: 'Not named', ms: 5 }]);
});
const at = (hour: number, result: string, kda?: string, name = 'Hardpoint', map?: string): Match => ({ time: hour * 3600e3, side: 'mp', ranked: true, result, kda, name, map });
test('a session ends at a long break', () => { expect(lastSession([at(1, 'Won'), at(10, 'Won'), at(11, 'Lost')]).map((m) => m.time / 3600e3)).toEqual([11, 10]); });
test('totals leave matches without deaths out of K/D', () => {
  expect(sum([at(1, 'Won', '10/5/1'), at(2, 'Lost', '30 kills'), at(3, 'Won')])).toMatchObject({ count: 3, won: 2, lost: 1, kills: 40, kd: '2.00', best: { kda: '30 kills' } });
});
test('records and groups', () => {
  const all = [at(3, 'Lost', '9/0/0', 'Frontline', 'Raid'), at(1, 'Won', '20/10/1'), at(2, 'Won', '5/5/5')];
  expect(records(all)).toMatchObject({ longest: 2, kd: { value: 9 }, kills: { kda: '20/10/1' } });
  expect(groups(all, 'name').map((g) => [g.name, g.count])).toEqual([['Hardpoint', 2], ['Frontline', 1]]);
  expect(groups(all, 'map')).toHaveLength(1);
});
test('screenshot names give the time', () => {
  const now = +new Date(2027, 0, 1), want = +new Date(2026, 11, 29, 1, 44, 10);
  expect(shotTime('Screenshot_2026-12-29-01-44-10-55_abc.jpg', now)).toBe(want);
  expect(shotTime('Screenshot_20261229_014410.png', now)).toBe(want);
  expect(shotTime('1000012345.jpg', now)).toBe(now);
});
test('times read well', () => { expect(duration(5_400_000)).toBe('1 h 30 min'); expect(clock(3_725_000)).toBe('1:02:05'); });
test('suggests the biggest text as the name, not buttons', () => {
  expect(nameIdeas([line('Equip', 0, 0, 9, 60), line('AK-47', 0, 0, 9, 50), line('ak-47', 0, 0, 9, 40), line('12', 0, 0, 9, 90)])).toEqual(['AK-47']);
});
