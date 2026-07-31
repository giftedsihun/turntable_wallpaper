export type TurntableType = "2d" | "3d";
export type AppMode = "window" | "wallpaper";
export type AudioSourceKind = "file" | "system";

export interface TrackInfo {
  id: string;
  name: string;
  artist?: string;
  path?: string;
  artwork?: string;
  source: "file" | "streaming";
}

export interface AppSettings {
  mode: AppMode;
  turntableType: TurntableType;
  turntableModel: string;
  audioSource: AudioSourceKind;
  lastTrack?: TrackInfo;
  lastPosition: number;
  launchAtLogin: boolean;
}
