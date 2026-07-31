import { contextBridge, ipcRenderer } from "electron";
import type { AppMode, AppSettings, TurntableType } from "../shared/types";

contextBridge.exposeInMainWorld("lp", {
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke("settings:get"),
  updateSettings: (patch: Partial<AppSettings>): Promise<void> => ipcRenderer.invoke("settings:update", patch),
  openFiles: (): Promise<void> => ipcRenderer.invoke("files:open"),
  openModel: (): Promise<string | undefined> => ipcRenderer.invoke("model:open"),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke("external:open", url),
  setMode: (mode: AppMode): Promise<void> => ipcRenderer.invoke("window:set-mode", mode),
  setType: (type: TurntableType): Promise<void> => ipcRenderer.invoke("window:set-type", type),
  wallpaperSupported: (): Promise<boolean> => ipcRenderer.invoke("system:is-wallpaper-supported"),
  onFiles: (listener: (paths: string[]) => void): void => { ipcRenderer.on("app:files", (_event, paths) => listener(paths)); },
  onTogglePlayback: (listener: () => void): void => { ipcRenderer.on("app:toggle-playback", listener); },
  onType: (listener: (type: TurntableType) => void): void => { ipcRenderer.on("app:type", (_event, type) => listener(type)); },
  onRenderPaused: (listener: (paused: boolean) => void): void => { ipcRenderer.on("app:render-paused", (_event, paused) => listener(paused)); }
});
