import { app, BrowserWindow, desktopCapturer, dialog, ipcMain, screen, powerMonitor, session, shell } from "electron";
import path from "node:path";
import { appStore } from "./store";
import { applyWallpaperWindowStyle, restoreWindowStyle } from "./wallpaper";
import { createTray } from "./tray";
import type { AppMode, AppSettings, TurntableType } from "../shared/types";

let mainWindow: BrowserWindow | null = null;
let quitting = false;

function createWindow(): void {
  const state = appStore.store;
  const wallpaper = state.mode === "wallpaper" && process.platform === "win32";
  const bounds = wallpaper ? screen.getPrimaryDisplay().bounds : { width: 1320, height: 820 };
  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 620,
    frame: !wallpaper,
    transparent: wallpaper,
    backgroundColor: wallpaper ? "#00000000" : "#17130f",
    webPreferences: { preload: path.join(__dirname, "../preload/index.js"), contextIsolation: true, nodeIntegration: false }
  });
  if (wallpaper) applyWallpaperWindowStyle(mainWindow);
  else restoreWindowStyle(mainWindow);
  if (wallpaper) {
    // The fallback must accept focus and pointer input for its on-screen controls.
    mainWindow.setFocusable(true);
  }
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  mainWindow.on("close", (event) => {
    if (!quitting) { event.preventDefault(); mainWindow?.hide(); }
  });
}

function send(channel: string, ...args: unknown[]): void { mainWindow?.webContents.send(channel, ...args); }

function setMode(mode: AppMode): void {
  appStore.set("mode", mode);
  send("app:mode", mode);
  if (mainWindow) { quitting = true; mainWindow.destroy(); quitting = false; }
  createWindow();
}

app.whenReady().then(() => {
  if (process.platform === "win32") {
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const [primaryScreen] = await desktopCapturer.getSources({ types: ["screen"] });
        callback(primaryScreen ? { video: primaryScreen, audio: "loopback" } : {});
      } catch (error) {
        console.error("Desktop audio capture setup failed", error);
        callback({});
      }
    });
  }
  // This is a wallpaper-first application: every launch begins on the
  // Windows desktop rather than reopening the last floating control window.
  if (process.platform === "win32") appStore.set("mode", "wallpaper");
  createWindow();
  createTray({
    show: () => { mainWindow?.show(); mainWindow?.focus(); },
    togglePlayback: () => send("app:toggle-playback"),
    chooseFiles: () => void openFiles(),
    setMode,
    setType: (type) => { appStore.set("turntableType", type); send("app:type", type); },
    toggleLogin: () => { const enabled = !appStore.get("launchAtLogin"); appStore.set("launchAtLogin", enabled); app.setLoginItemSettings({ openAtLogin: enabled }); },
    quit: () => { quitting = true; app.quit(); },
    getLogin: () => appStore.get("launchAtLogin")
  });
  powerMonitor.on("suspend", () => send("app:render-paused", true));
  powerMonitor.on("resume", () => send("app:render-paused", false));
});

async function openFiles(): Promise<void> {
  const result = await dialog.showOpenDialog({ properties: ["openFile", "multiSelections"], filters: [{ name: "Audio", extensions: ["mp3", "wav", "m4a", "ogg", "flac", "aac"] }] });
  if (!result.canceled) send("app:files", result.filePaths);
}

async function openModel(): Promise<string | undefined> {
  const result = await dialog.showOpenDialog({
    title: "Choose a turntable model",
    properties: ["openFile"],
    filters: [{ name: "glTF binary model", extensions: ["glb"] }]
  });
  return result.canceled ? undefined : result.filePaths[0];
}

ipcMain.handle("settings:get", (): AppSettings => appStore.store);
ipcMain.handle("settings:update", (_event, patch: Partial<AppSettings>) => { Object.entries(patch).forEach(([key, value]) => appStore.set(key as keyof AppSettings, value as never)); });
ipcMain.handle("files:open", openFiles);
ipcMain.handle("model:open", openModel);
ipcMain.handle("external:open", async (_event, value: string) => {
  const url = new URL(value);
  const allowedHosts = ["youtube.com", "www.youtube.com", "music.youtube.com", "soundcloud.com", "open.spotify.com"];
  if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname)) throw new Error("Unsupported music service URL");
  await shell.openExternal(url.toString());
});
ipcMain.handle("window:set-mode", (_event, mode: AppMode) => setMode(mode));
ipcMain.handle("window:set-type", (_event, type: TurntableType) => { appStore.set("turntableType", type); });
ipcMain.handle("system:is-wallpaper-supported", () => process.platform === "win32");
app.on("window-all-closed", () => { /* Tray keeps the app alive until explicit quit. */ });
app.on("activate", () => { if (!mainWindow) createWindow(); else mainWindow.show(); });
