import { app, Menu, nativeImage, Tray } from "electron";
import type { AppMode, TurntableType } from "../shared/types";

export function createTray(actions: {
  show: () => void;
  togglePlayback: () => void;
  chooseFiles: () => void;
  setMode: (mode: AppMode) => void;
  setType: (type: TurntableType) => void;
  toggleLogin: () => void;
  quit: () => void;
  getLogin: () => boolean;
}): Tray {
  const icon = nativeImage.createFromDataURL("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTUiIGZpbGw9IiMxYjE3MTMiLz48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIxMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZWRjZjhmIiBzdHJva2Utd2lkdGg9IjIiLz48Y2lyY2xlIGN4PSIxNiIgY3k9IjE2IiByPSIzIiBmaWxsPSIjZWRjZjhmIi8+PC9zdmc+");
  const tray = new Tray(icon);
  tray.setToolTip("LP Wallpaper");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Open controls", click: actions.show },
    { label: "Play / pause", click: actions.togglePlayback },
    { label: "Add music files", click: actions.chooseFiles },
    { type: "separator" },
    { label: "Window mode", click: () => actions.setMode("window") },
    { label: "Wallpaper mode (Windows)", click: () => actions.setMode("wallpaper") },
    { type: "separator" },
    { label: "2D turntable", click: () => actions.setType("2d") },
    { label: "3D turntable", click: () => actions.setType("3d") },
    { type: "separator" },
    { label: "Launch at login", type: "checkbox", checked: actions.getLogin(), click: actions.toggleLogin },
    { label: "Quit", click: actions.quit }
  ]));
  tray.on("click", actions.show);
  return tray;
}
