import type { Colour } from '../../modules/playtracker';

export type Theme = { bg: string; panel: string; raised: string; line: string; text: string; dim: string; accent: string; onAccent: string; bad: string };
type Hsl = [number, number, number];

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;

export function toHsl(hex: string): Hsl {
  const [r, g, b] = [channel(hex, 0), channel(hex, 1), channel(hex, 2)];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

export function toHex([h, s, l]: Hsl): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function contrast(a: string, b: string): number {
  const lum = (hex: string) => [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => { const c = channel(hex, i); return sum + w * (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }, 0);
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** Used until the game's icon has been read, and for icons without colour. */
const PLAIN: Hsl = [42, 0.85, 0.6];

/** Builds the whole look from the game's current icon. */
export function makeTheme(colours: Colour[] = []): Theme {
  const total = colours.reduce((n, c) => n + c.weight, 0) || 1;
  const best = colours.map((c) => ({ hsl: toHsl(c.hex), share: c.weight / total }))
    .filter(({ hsl: [, s, l], share }) => s > 0.3 && l > 0.15 && l < 0.9 && share > 0.01)
    .sort((a, b) => score(b) - score(a))[0];
  const [h, s] = best?.hsl ?? PLAIN;
  const bg = toHex([h, 0.16, 0.05]);
  let l = 0.6;
  while (contrast(toHex([h, Math.max(s, 0.6), l]), bg) < 6 && l < 0.85) l += 0.02;
  const accent = toHex([h, Math.max(s, 0.6), l]);
  return {
    bg, accent, panel: toHex([h, 0.13, 0.095]), raised: toHex([h, 0.12, 0.15]), line: toHex([h, 0.1, 0.22]),
    text: toHex([h, 0.12, 0.96]), dim: toHex([h, 0.08, 0.68]), bad: '#ff8b7d',
    onAccent: contrast(accent, '#0a0a0a') >= contrast(accent, '#ffffff') ? '#0a0a0a' : '#ffffff',
  };
}
const score = (c: { hsl: Hsl; share: number }) => c.hsl[1] * Math.sqrt(c.share);
