import { useMemo } from 'react';
import Storage from 'expo-sqlite/kv-store';
import { File, Paths } from 'expo-file-system';
import { create } from 'zustand';
import Playtracker, { type GameInfo, type NativeState } from '../../modules/playtracker';
import { makeTheme, type Theme } from './theme';
import type { Career, Session } from './stats';

export const KINDS = ['character', 'gun', 'skin'] as const;
export type Kind = (typeof KINDS)[number];
export type Item = { id: string; kind: Kind; name: string; file: string; ratio: number; main: boolean; added: number };
/** Same names as Moment.kt and the computer's MODES setting. */
export const MODES = ['Multiplayer', 'MP Ranked', 'Battle Royale', 'BR Ranked', 'Zombies', 'DMZ: Recon', 'In the lobby'];

type State = {
  native: NativeState; sessions: Session[]; game: GameInfo | null; theme: Theme;
  items: Item[];
  refresh(): void; loadGame(): Promise<void>;
  saveItem(item: Item): void; removeItem(id: string): void;
};

const load = <T,>(key: string, otherwise: T): T => { try { return JSON.parse(Storage.getItemSync(key) ?? '') as T; } catch { return otherwise; } };
const save = (key: string, value: unknown) => Storage.setItemSync(key, JSON.stringify(value));
const native = Playtracker.getState();
const savedGame = load<GameInfo | null>('game', null);

export const useStore = create<State>((set, get) => ({
  native, sessions: JSON.parse(native.sessions), game: savedGame, theme: makeTheme(savedGame?.colours),
  items: load('items', []),
  refresh() { const n = Playtracker.getState(); set({ native: n, sessions: JSON.parse(n.sessions) }); },
  async loadGame() { const game = await Playtracker.getGame(); save('game', game); set({ game, theme: makeTheme(game?.colours) }); },
  saveItem(item) {
    // One main of each kind.
    const rest = get().items.filter((i) => i.id !== item.id).map((i) => (item.main && i.kind === item.kind ? { ...i, main: false } : i));
    const items = [item, ...rest].sort((a, b) => b.added - a.added);
    save('items', items); set({ items });
  },
  removeItem(id) {
    const gone = get().items.find((i) => i.id === id), items = get().items.filter((i) => i.id !== id);
    save('items', items); set({ items });
    if (gone) { const f = new File(Paths.document, gone.file); if (f.exists) f.delete(); }
  },
}));

export const useCareer = (): Career => { const raw = useStore((s) => s.native.career); return useMemo(() => JSON.parse(raw), [raw]); };
export const useTheme = () => useStore((s) => s.theme);
export const imageOf = (item: Item) => new File(Paths.document, item.file).uri;
export const keepImage = async (uri: string, id: string) => { const name = `item-${id}.jpg`; await new File(uri).copy(new File(Paths.document, name)); return name; };
