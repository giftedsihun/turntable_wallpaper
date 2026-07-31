import type { TrackInfo } from "../../shared/types";

export interface TurntableRenderer {
  mount(container: HTMLElement): void;
  setPlaying(isPlaying: boolean): void;
  setSpeed(speed: number): void;
  setTrackName(name: string | null): void;
  swapRecord(track: TrackInfo): void;
  setPausedBySystem(paused: boolean): void;
  destroy(): void;
}
