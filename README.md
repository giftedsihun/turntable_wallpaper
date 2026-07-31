# LP Wallpaper

A Windows-first Electron wallpaper app that turns desktop audio into a living
turntable scene. It supports local audio playback, 2D and 3D turntables, a
selectable model catalog, and imported `.glb` turntable models.

## Run locally

```bash
npm install
npm start
```

Use `npm run build` to create the production files in `dist/`.

## Notes

- Desktop audio reactivity uses Windows loopback capture and requires the
  operating system's initial screen/audio-sharing permission.
- Wallpaper attachment uses an optional Windows native adapter. If it is not
  available, the app uses an interactive desktop-sized fallback window.
- See [CREDITS.md](CREDITS.md) for bundled 3D model attribution and licenses.
