import type { TrackInfo, TurntableType } from "../shared/types";
import type { TurntableRenderer } from "./turntables/TurntableRenderer";
import { Turntable2D } from "./turntables/turntable2d/Turntable2D";
import { Turntable3D } from "./turntables/turntable3d/Turntable3D";

declare global { interface Window { lp: { getSettings(): Promise<import("../shared/types").AppSettings>; updateSettings(patch: Partial<import("../shared/types").AppSettings>): Promise<void>; openFiles(): Promise<void>; openModel(): Promise<string | undefined>; openExternal(url: string): Promise<void>; setMode(mode: import("../shared/types").AppMode): Promise<void>; setType(type: TurntableType): Promise<void>; wallpaperSupported(): Promise<boolean>; onFiles(listener: (paths: string[]) => void): void; onTogglePlayback(listener: () => void): void; onType(listener: (type: TurntableType) => void): void; onRenderPaused(listener: (paused: boolean) => void): void; }; } }

const audio = document.querySelector<HTMLAudioElement>("#audio")!;
const deck = document.querySelector<HTMLElement>("#turntable")!;
const dropZone = document.querySelector<HTMLElement>("#deck-drop-zone")!;
const list = document.querySelector<HTMLElement>("#track-list")!;
const trackName = document.querySelector<HTMLElement>("#track-name")!;
const trackArtist = document.querySelector<HTMLElement>("#track-artist")!;
const playButton = document.querySelector<HTMLButtonElement>("#play")!;
const seek = document.querySelector<HTMLInputElement>("#seek")!;
const elapsed = document.querySelector<HTMLElement>("#elapsed")!;
const duration = document.querySelector<HTMLElement>("#duration")!;
const statusDot = document.querySelector<HTMLElement>("#status-dot")!;
const statusText = document.querySelector<HTMLElement>("#status-text")!;
let renderer: TurntableRenderer;
let tracks: TrackInfo[] = [];
let current: TrackInfo | undefined;
let type: TurntableType = "3d";
let modelFile = "audio-technica-at-lp120xbt.glb";
let audioContext: AudioContext | undefined;
let analyser: AnalyserNode | undefined;
let analysisFrame = 0;
let systemStream: MediaStream | undefined;
let systemContext: AudioContext | undefined;
let systemAnalysisFrame = 0;

function makeRenderer(next: TurntableType): void {
  renderer?.destroy();
  type = next;
  renderer = next === "2d" ? new Turntable2D() : new Turntable3D(modelFile);
  renderer.mount(deck); renderer.setTrackName(current?.name ?? null); renderer.setPlaying(!audio.paused);
  document.querySelectorAll<HTMLButtonElement>("[data-type]").forEach(button => button.classList.toggle("active", button.dataset.type === next));
  void window.lp.updateSettings({ turntableType: next, turntableModel: modelFile });
}

function format(seconds: number): string { if (!Number.isFinite(seconds)) return "0:00"; return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`; }
function setStatus(live: boolean): void { statusDot.classList.toggle("live", live); statusText.textContent = live ? "PLAYING" : "STANDBY"; playButton.textContent = live ? "PAUSE" : "PLAY"; }
function renderShelf(): void {
  list.innerHTML = ""; document.querySelector("#track-count")!.textContent = `${tracks.length} record${tracks.length === 1 ? "" : "s"}`;
  tracks.forEach(track => { const card = document.createElement("button"); card.className = "track-card"; card.draggable = true; card.innerHTML = `<span class="cover"></span><span><b>${escapeHtml(track.name)}</b><small>${escapeHtml(track.artist || "Local file")}</small></span>`; card.onclick = () => playTrack(track); card.addEventListener("dragstart", event => event.dataTransfer?.setData("application/x-lp-track", track.id)); list.append(card); });
}
function escapeHtml(value: string): string { const el = document.createElement("span"); el.textContent = value; return el.innerHTML; }
function addPaths(paths: string[]): void { const added = paths.map(path => ({ id: crypto.randomUUID(), name: path.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || "Untitled", path, source: "file" as const })); tracks.push(...added); renderShelf(); if (!current && added[0]) playTrack(added[0]); }
function playTrack(track: TrackInfo): void { if (!track.path) return; current = track; audio.src = `file:///${track.path.replace(/\\/g, "/")}`; trackName.textContent = track.name; trackArtist.textContent = track.artist || "Local file"; renderer.swapRecord(track); renderer.setTrackName(track.name); void audio.play(); void window.lp.updateSettings({ lastTrack: track, lastPosition: 0 }); }
function togglePlayback(): void { if (!audio.src && tracks[0]) playTrack(tracks[0]); else if (audio.paused) void audio.play(); else audio.pause(); }
function startAnalysis(): void { if (audioContext) return; audioContext = new AudioContext(); const source = audioContext.createMediaElementSource(audio); analyser = audioContext.createAnalyser(); analyser.fftSize = 256; source.connect(analyser); analyser.connect(audioContext.destination); const data = new Uint8Array(analyser.frequencyBinCount); const tick = () => { analysisFrame = requestAnimationFrame(tick); analyser?.getByteFrequencyData(data); const level = data.reduce((sum, value) => sum + value, 0) / data.length / 255; renderer.setSpeed(audio.paused ? 0 : Math.max(.2, level * 3)); }; tick(); }
async function startSystemAudioAnalysis(button: HTMLButtonElement): Promise<void> {
  if (systemStream) return;
  button.disabled = true; button.textContent = "CONNECTING...";
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true });
    const audioTracks = stream.getAudioTracks();
    stream.getVideoTracks().forEach(track => track.stop());
    if (!audioTracks.length) throw new Error("No desktop audio track was provided");
    systemStream = new MediaStream(audioTracks);
    systemContext = new AudioContext();
    await systemContext.resume();
    const source = systemContext.createMediaStreamSource(systemStream);
    const meter = systemContext.createAnalyser(); meter.fftSize = 256; source.connect(meter);
    const frequencyData = new Uint8Array(meter.frequencyBinCount);
    const timeData = new Uint8Array(meter.fftSize);
    renderer.setPlaying(true);
    renderer.setSpeed(.42);
    statusDot.classList.add("live"); statusText.textContent = "LISTENING";
    const tick = () => {
      if (!systemStream) return;
      systemAnalysisFrame = requestAnimationFrame(tick);
      meter.getByteFrequencyData(frequencyData);
      meter.getByteTimeDomainData(timeData);
      const frequencyLevel = frequencyData.reduce((sum, value) => sum + value, 0) / frequencyData.length / 255;
      const rms = Math.sqrt(timeData.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / timeData.length);
      const level = Math.max(frequencyLevel, rms);
      // Keep the platter moving while the desktop connection is active; audio only changes its speed.
      renderer.setPlaying(true); renderer.setSpeed(.42 + Math.min(.58, level * 4));
      statusDot.classList.toggle("live", level > .006);
      statusText.textContent = level > .006 ? "AUDIO DETECTED" : "LISTENING";
    };
    audioTracks[0].addEventListener("ended", () => stopSystemAudioAnalysis(button));
    trackName.textContent = "Desktop audio reactive"; trackArtist.textContent = "Listening to Windows output";
    void window.lp.updateSettings({ audioSource: "system" });
    button.textContent = "DESKTOP AUDIO ON"; tick();
  } catch (error) {
    console.warn("Desktop audio capture was not started", error);
    systemStream = undefined; button.disabled = false; button.textContent = "DESKTOP AUDIO: RETRY";
    trackArtist.textContent = "Desktop audio was unavailable. Click here to retry.";
  }
}
function stopSystemAudioAnalysis(button: HTMLButtonElement): void {
  cancelAnimationFrame(systemAnalysisFrame); systemAnalysisFrame = 0;
  systemStream?.getTracks().forEach(track => track.stop()); systemStream = undefined;
  void systemContext?.close(); systemContext = undefined;
  renderer.setPlaying(!audio.paused); setStatus(!audio.paused);
  button.disabled = false; button.textContent = "DESKTOP AUDIO: AUTO";
  void window.lp.updateSettings({ audioSource: "file" });
}

document.querySelector("#add-files")?.addEventListener("click", () => void window.lp.openFiles());
const services = [
  { label: "YouTube", host: "https://www.youtube.com/results?search_query=" },
  { label: "SoundCloud", host: "https://soundcloud.com/search?q=" },
  { label: "Spotify", host: "https://open.spotify.com/search/" }
];
const discovery = document.createElement("section");
discovery.className = "discovery";
discovery.innerHTML = `<strong>DISCOVER ONLINE</strong><p>Choose a genre. Each service opens its official live catalog, so results stay current without scraping or copying audio.</p><select aria-label="Genre"><option>lofi hip hop</option><option>jazz vinyl</option><option>house music</option><option>indie rock</option><option>ambient</option><option>k-pop</option></select><div></div>`;
document.querySelector(".service-note")?.replaceWith(discovery);
const genrePicker = discovery.querySelector<HTMLSelectElement>("select")!;
const serviceButtons = discovery.querySelector("div")!;
services.forEach(service => { const button = document.createElement("button"); button.textContent = service.label; button.addEventListener("click", () => void window.lp.openExternal(`${service.host}${encodeURIComponent(genrePicker.value)}`)); serviceButtons.append(button); });
const desktopAudioButton = document.createElement("button");
desktopAudioButton.className = "desktop-audio"; desktopAudioButton.textContent = "DESKTOP AUDIO: AUTO";
desktopAudioButton.addEventListener("click", () => { if (systemStream) stopSystemAudioAnalysis(desktopAudioButton); else void startSystemAudioAnalysis(desktopAudioButton); });
discovery.append(desktopAudioButton);
playButton.addEventListener("click", togglePlayback);
document.querySelector("#previous")?.addEventListener("click", () => { const index = current ? tracks.indexOf(current) : 0; playTrack(tracks[(index - 1 + tracks.length) % tracks.length]); });
document.querySelector("#next")?.addEventListener("click", () => { const index = current ? tracks.indexOf(current) : -1; playTrack(tracks[(index + 1) % tracks.length]); });
audio.addEventListener("play", () => { startAnalysis(); void audioContext?.resume(); renderer.setPlaying(true); setStatus(true); });
audio.addEventListener("pause", () => { renderer.setPlaying(false); setStatus(false); });
audio.addEventListener("ended", () => document.querySelector<HTMLButtonElement>("#next")?.click());
audio.addEventListener("loadedmetadata", () => { duration.textContent = format(audio.duration); });
audio.addEventListener("timeupdate", () => { elapsed.textContent = format(audio.currentTime); seek.value = String(audio.duration ? audio.currentTime / audio.duration * 1000 : 0); void window.lp.updateSettings({ lastPosition: audio.currentTime }); });
seek.addEventListener("input", () => { if (audio.duration) audio.currentTime = Number(seek.value) / 1000 * audio.duration; });
document.querySelector("#volume")?.addEventListener("click", () => { audio.muted = !audio.muted; document.querySelector("#volume")!.textContent = audio.muted ? "MUTED" : "VOL"; });
document.querySelectorAll<HTMLButtonElement>("[data-type]").forEach(button => button.addEventListener("click", () => { const next = button.dataset.type as TurntableType; makeRenderer(next); void window.lp.setType(next); }));
const modelPicker = document.createElement("select");
modelPicker.className = "model-select";
modelPicker.id = "model-select";
modelPicker.innerHTML = "<option value=\"audio-technica-at-lp120xbt.glb\">Audio-Technica AT-LP120XBT (realistic)</option><option value=\"pastel-record-player.glb\">Pastel record player</option><option value=\"turntable-record-player.glb\">Classic turntable</option><option value=\"artifacts-record-player.glb\">Artifacts player</option>";
const typeHeading = document.querySelector(".type-grid");
if (typeHeading) {
  const label = document.createElement("p"); label.className = "eyebrow"; label.textContent = "3D MODEL";
  const note = document.createElement("p"); note.className = "help"; note.textContent = "Includes a realistic Audio-Technica model and CC-BY models; credits are included with the app.";
  typeHeading.insertAdjacentElement("afterend", label); label.insertAdjacentElement("afterend", modelPicker); modelPicker.insertAdjacentElement("afterend", note);
}
modelPicker.addEventListener("change", () => { modelFile = modelPicker.value; if (type === "3d") makeRenderer("3d"); });
const importButton = document.createElement("button");
importButton.className = "option";
importButton.textContent = "IMPORT YOUR .GLB";
modelPicker.insertAdjacentElement("afterend", importButton);
importButton.addEventListener("click", async () => {
  const selected = await window.lp.openModel();
  if (!selected) return;
  modelFile = `file:///${selected.replace(/\\/g, "/")}`;
  const option = new Option(`Imported: ${selected.split(/[\\/]/).pop()}`, modelFile, true, true);
  modelPicker.add(option);
  if (type === "3d") makeRenderer("3d");
});
document.querySelector("#mode-toggle")?.addEventListener("click", async () => { const settings = await window.lp.getSettings(); void window.lp.setMode(settings.mode === "window" ? "wallpaper" : "window"); });
dropZone.addEventListener("dragover", event => { event.preventDefault(); dropZone.classList.add("drag-over"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", event => { event.preventDefault(); dropZone.classList.remove("drag-over"); const id = event.dataTransfer?.getData("application/x-lp-track"); const track = tracks.find(item => item.id === id); if (track) playTrack(track); });
window.lp.onFiles(addPaths); window.lp.onTogglePlayback(togglePlayback); window.lp.onType(makeRenderer); window.lp.onRenderPaused(paused => renderer.setPausedBySystem(paused));

(async () => { const settings = await window.lp.getSettings(); const supported = await window.lp.wallpaperSupported(); type = settings.turntableType; modelFile = settings.turntableModel || modelFile; const existing = [...modelPicker.options].find(option => option.value === modelFile); if (existing) existing.selected = true; else modelPicker.add(new Option(`Imported: ${modelFile.split(/[\\/]/).pop()}`, modelFile, true, true)); makeRenderer(type); const modeToggle = document.querySelector<HTMLButtonElement>("#mode-toggle")!; modeToggle.textContent = settings.mode === "wallpaper" ? "RETURN TO WINDOW" : "WINDOW MODE"; if (!supported) { modeToggle.disabled = true; modeToggle.textContent = "WINDOW ONLY"; } if (settings.lastTrack?.path) { tracks = [settings.lastTrack]; renderShelf(); current = settings.lastTrack; trackName.textContent = current.name; trackArtist.textContent = "Restored local file"; renderer.setTrackName(current.name); audio.src = `file:///${current.path.replace(/\\/g, "/")}`; audio.addEventListener("loadedmetadata", () => { audio.currentTime = settings.lastPosition; }, { once: true }); }
  // The Electron main process already selects the Windows loopback source.
  // Start it on launch; the button remains only as a recovery control if the OS denies it.
  void startSystemAudioAnalysis(desktopAudioButton);
})();
window.addEventListener("beforeunload", () => { cancelAnimationFrame(analysisFrame); cancelAnimationFrame(systemAnalysisFrame); });
