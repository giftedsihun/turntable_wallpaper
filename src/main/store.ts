import Store from "electron-store";
import type { AppSettings } from "../shared/types";

const defaults: AppSettings = {
  mode: "window",
  turntableType: "3d",
  turntableModel: "audio-technica-at-lp120xbt.glb",
  audioSource: "file",
  lastPosition: 0,
  launchAtLogin: false
};

export const settings = new Store<AppSettings>({ defaults });

// electron-store inherits these APIs from `conf`; its current declaration
// omits inherited members under CommonJS compilation in some TS versions.
export const appStore = settings as unknown as {
  store: AppSettings;
  get<K extends keyof AppSettings>(key: K): AppSettings[K];
  set<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void;
};
