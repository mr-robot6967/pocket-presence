import type { Line } from '../../modules/playtracker';

export type Session = { start: number; end: number; mode: string | null };
export type Side = 'mp' | 'br';
export type Match = { time: number; side: string; ranked: boolean; name?: string; map?: string; result?: string; team?: number; foe?: number; kda?: string; score?: string; impact?: string; mvp?: boolean };
export type SideCareer = { rank?: { tier: string; xp?: number; max?: number }; season?: [string, string][]; life?: [string, string][]; guns?: { name: string; stats: [string, string][] }[]; log?: { time: number; xp: number; tier: string }[] };
/** Written by Career.kt. */
export type Career = { player?: string; level?: number; xp?: number; xpMax?: number; at?: number; matches?: Match[] } & Partial<Record<Side, SideCareer>>;

export const when = (time: number) => new Date(time).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** When a screenshot was taken, from names like Screenshot_2026-12-29-01-44-10. */
export function shotTime(name: string | null | undefined, otherwise: number) {
  const p = name?.match(/(20\d\d)[-_]?(\d\d)[-_]?(\d\d)[-_ ]?(\d\d)[-_]?(\d\d)[-_]?(\d\d)/)?.slice(1).map(Number);
  const time = p ? +new Date(p[0]!, p[1]! - 1, p[2]!, p[3]!, p[4]!, p[5]!) : NaN;
  return time > 0 && time <= otherwise ? time : otherwise;
}

/** "11/7/4" or "22 kills". */
export function kda(m: Match) {
  const full = m.kda?.match(/^(\d+)\/(\d+)\/(\d+)$/), kills = m.kda?.match(/^(\d+) kills$/);
  return full ? { k: +full[1]!, d: +full[2]!, a: +full[3]! } : kills ? { k: +kills[1]!, d: null, a: null } : null;
}

/** Totals for a set of matches. K/D only counts matches whose deaths are known. */
export function sum(matches: Match[]) {
  let won = 0, lost = 0, kills = 0, k = 0, d = 0, known = 0, best: Match | null = null;
  for (const m of matches) {
    if (m.result === 'Won') won++; else if (m.result === 'Lost') lost++;
    const s = kda(m);
    if (!s) continue;
    kills += s.k;
    if (s.d !== null) { k += s.k; d += s.d; known++; }
    if (!best || s.k > kda(best)!.k) best = m;
  }
  return { count: matches.length, won, lost, kills, kd: known ? (k / Math.max(d, 1)).toFixed(2) : null, best };
}

/** The newest run of matches with no break longer than 90 minutes. */
export function lastSession(matches: Match[]) {
  const all = [...matches].sort((a, b) => b.time - a.time), out: Match[] = [];
  for (const m of all) { if (out.length && out[out.length - 1]!.time - m.time > 90 * 60_000) break; out.push(m); }
  return out;
}

export function groups(matches: Match[], by: 'name' | 'map') {
  const sets = new Map<string, Match[]>();
  for (const m of matches) { const key = m[by]; if (key) sets.set(key, [...(sets.get(key) ?? []), m]); }
  return [...sets].map(([name, list]) => ({ name, ...sum(list) })).sort((a, b) => b.count - a.count || b.won - a.won);
}

export function records(matches: Match[]) {
  let streak = 0, longest = 0, kd: { value: number; m: Match } | null = null;
  for (const m of [...matches].sort((a, b) => a.time - b.time)) {
    streak = m.result === 'Won' ? streak + 1 : 0; longest = Math.max(longest, streak);
    const s = kda(m);
    if (s && s.d !== null) { const value = s.k / Math.max(s.d, 1); if (!kd || value > kd.value) kd = { value, m }; }
  }
  return { longest, kd, kills: sum(matches).best };
}

const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** Play time per day for the last seven days, oldest first. Time past midnight counts for the next day. */
export function week(sessions: Session[], now: number) {
  return Array.from({ length: 7 }, (_, i) => {
    const from = new Date(dayStart(now)); from.setDate(from.getDate() - 6 + i);
    const to = new Date(from); to.setDate(to.getDate() + 1);
    const ms = sessions.reduce((n, s) => n + Math.max(0, Math.min(s.end, +to) - Math.max(s.start, +from)), 0);
    return { from: +from, ms };
  });
}

export function byMode(sessions: Session[], since: number) {
  const sums = new Map<string, number>();
  for (const s of sessions) if (s.end > since) sums.set(s.mode ?? 'Not named', (sums.get(s.mode ?? 'Not named') ?? 0) + s.end - Math.max(s.start, since));
  return [...sums].map(([mode, ms]) => ({ mode, ms })).sort((a, b) => b.ms - a.ms);
}

export function duration(ms: number) {
  const m = Math.floor(ms / 60_000), h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)), two = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** Words from a screenshot that could be the name of a gun or character. */
export function nameIdeas(lines: Line[]) {
  const seen = new Set<string>();
  return [...lines].sort((a, b) => b.h - a.h).map((l) => l.text.trim())
    .filter((t) => t.length > 2 && t.length < 32 && /[a-z]/i.test(t) && !/^(back|equip|equipped|loadout|share|preview|gunsmith|store|select|details)$/i.test(t))
    .filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, 5);
}
