import type { TrackInfo } from "../../../shared/types";
import type { TurntableRenderer } from "../TurntableRenderer";

export class Turntable2D implements TurntableRenderer {
  private root?: HTMLElement;
  mount(container: HTMLElement): void {
    container.innerHTML = `<section class="tt2d" aria-label="2D walnut turntable"><div class="dust"></div><div class="platter"><div class="record"><div class="grooves"></div><div class="label"><span class="label-name">SELECT A RECORD</span><small>LP WALLPAPER</small></div><i class="spindle"></i></div></div><div class="arm-base"><div class="tonearm"><i></i></div></div><div class="tt-brand">ORBITAL / 33</div></section>`;
    this.root = container.firstElementChild as HTMLElement;
  }
  setPlaying(playing: boolean): void { this.root?.classList.toggle("is-playing", playing); }
  setSpeed(speed: number): void { if (this.root) this.root.style.setProperty("--speed", `${Math.max(speed, 0.08)}`); }
  setTrackName(name: string | null): void { const label = this.root?.querySelector(".label-name"); if (label) label.textContent = name || "SELECT A RECORD"; }
  swapRecord(track: TrackInfo): void { this.root?.classList.add("is-swapping"); window.setTimeout(() => this.root?.classList.remove("is-swapping"), 620); this.setTrackName(track.name); }
  setPausedBySystem(paused: boolean): void { this.root?.classList.toggle("is-suspended", paused); }
  destroy(): void { this.root?.remove(); this.root = undefined; }
}
