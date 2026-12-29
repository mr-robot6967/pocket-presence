import { NativeModule, requireNativeModule } from 'expo';

export type Colour = { hex: string; weight: number };
export type GameInfo = { package: string; version: string; updatedAt: number; icon: string; colours: Colour[] };
export type Line = { text: string; x: number; y: number; w: number; h: number };
export type NativeState = {
  enabled: boolean; canSeeUsage: boolean; readShots: boolean; linked: boolean;
  playStart: number; openStart: number; mode: string | null; squad: number; problem: string | null; sessions: string;
  /** JSON of Career: what the game's own pages said about the player. */
  career: string; playing: string | null;
};

declare class Playtracker extends NativeModule<{ onChange: () => void }> {
  getGame(): Promise<GameInfo | null>;
  getState(): NativeState;
  openUsageSettings(): void;
  setLink(link: string): void;
  setReadShots(on: boolean): void;
  setEnabled(on: boolean): void;
  /** Opens the game. */
  play(): void;
  /** Learns from a game screenshot. Resolves to the kind of page, or null when nothing was found. */
  learn(uri: string, time: number): Promise<string | null>;
  setMode(mode: string): void;
  setSquad(n: number): void;
  readText(uri: string): Promise<Line[]>;
}

export default requireNativeModule<Playtracker>('Playtracker');
