import { BrowserWindow } from "electron";

type WallpaperAdapter = {
  attach(window: BrowserWindow, options: { transparent: boolean; forwardKeyboardInput: boolean; forwardMouseInput: boolean }): void;
};

/**
 * Electron has no supported cross-platform API for placing a window behind
 * Windows desktop icons. This keeps the native WorkerW adapter isolated.
 */
export function applyWallpaperWindowStyle(window: BrowserWindow): boolean {
  if (process.platform !== "win32") return false;
  try {
    // The module performs the Progman/WorkerW SetParent sequence that puts
    // this window below desktop icons, the same class of integration used by
    // Wallpaper Engine.
    const adapter = require("electron-as-wallpaper") as WallpaperAdapter;
    adapter.attach(window, { transparent: true, forwardKeyboardInput: false, forwardMouseInput: false });
    window.setSkipTaskbar(true);
    return true;
  } catch (error) {
    // A WorkerW child sits behind desktop icons and cannot receive clicks.
    // Keep the fallback interactive so the playback and settings controls work.
    console.error("Wallpaper adapter failed to attach; using interactive desktop-sized fallback", error);
    window.setSkipTaskbar(true);
    window.setIgnoreMouseEvents(false);
    window.setAlwaysOnTop(false);
    return false;
  }
}

export function restoreWindowStyle(window: BrowserWindow): void {
  window.setIgnoreMouseEvents(false);
  window.setSkipTaskbar(false);
}
