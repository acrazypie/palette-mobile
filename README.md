# palette-mobile

iOS and Android apps for [Palette](https://github.com/acrazypie/colorPaletteGenerator), the colour palette generator, built with Capacitor.
The generator itself lives in the `web/` submodule and is never edited from here.

> **Status: Phase 4 done (icons and splash).** The generator runs inside the app on Android with
> native storage, clipboard, file export, share, haptics, back button, status bar and splash.
> iOS has never been built (see [`docs/IOS-TODO.md`](docs/IOS-TODO.md)).
> Next phases are in [`docs/PLAN.md`](docs/PLAN.md); the repo follows the same shape as
> [color-game-mobile](https://github.com/acrazypie/color-game-mobile)
> and [sudoku-mobile](https://github.com/acrazypie/sudoku-mobile).

## Setup

```bash
git clone --recurse-submodules <this repo>
npm ci
```

## Commands

| Command | What it does |
|---|---|
| `npm run build` | copies the generator from `web/` into `www/` and injects `native/` |
| `npm run sync` | build + `cap sync` (copies into the native projects) |
| `npm run android` | sync + open Android Studio |
| `npm run ios` | sync + open Xcode (macOS only) |
| `WEB_DIR=../colorPaletteGenerator npm run sync` | build from a local, unpushed web checkout |
| `PREVIEW=ios npm run build` | app UI in a desktop browser with a fake Capacitor (`python3 -m http.server -d www`); run `npm run build` again before syncing |
| `npm run assets` | regenerate all icons and splash screens (and the Android 12+ splash vector) from the mark drawn in `scripts/make-assets.mjs` |

Update the generator: `git submodule update --remote web && git add web && git commit`.

Planned for later phases: `npm run ios:xtool` (iPhone from Linux), `npm test` (in-app update rules).

## Android without Android Studio

```bash
cd android && ./gradlew assembleDebug    # needs ANDROID_HOME or android/local.properties
~/Android/Sdk/emulator/emulator -avd <avd> -gpu host   # -gpu host: default GPU mode crashes on Wayland
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Layout

Now:

- `web/` — the generator (submodule, public repo)
- `scripts/build-web.mjs` — the copy step (no bundler); ships `index.html`, `css/`, `js/`, `lang/`, `fonts/`, `icons/` only
- `scripts/preview-stub.js` — fake Capacitor for `PREVIEW` builds
- `scripts/make-assets.mjs` — draws the app icon (Palette's five-bar logo in Slate's icon style: grey bars, the middle one in mandarin with a halo) into `assets/` (icon, adaptive layers, light/dark splash) for `capacitor-assets`, and writes the Android 12+ splash icon `res/drawable(-night)/splash_mark.xml` and `res/values(-night)/splash_colors.xml` from the same numbers. The website keeps its own favicon
- `native/bridge.js` — storage (Preferences, `window.PaletteStorage`), clipboard, file export and share, haptics (`window.PaletteNative`), Android back button, status bar, splash
- `native/app.css` — app-only CSS (no selection/callout/overscroll), scoped to `html[data-platform="ios|android"]`; the generator's own CSS already handles safe areas
- `android/app/src/main/java/com/egenesio/palette/WindowBackgroundPlugin.java` — paints the window behind the system bars on WebView < 140
- `docs/IOS-TODO.md` — what's needed to build and test on iOS
- `android/`, `ios/` — generated native projects (committed), app id `com.egenesio.palette`

Planned:

- `native/ui.js` — app-only markup hooks: top/bottom bars, Settings, sheets
- `native/strings.js` — app-only strings in the generator's 6 languages
- `native/updates.js` — in-app updates on Android from GitHub releases (ported from color-game-mobile)
- `docs/` — plan, iOS notes, mockups
- `store/` — Play Store listing and graphics
- `.github/workflows/` — debug APK on push, signed APK/AAB on a `v*` tag

## App behaviour

- Saved values (last palette, saved palettes, prefs, theme, language) live in Preferences, mirrored to localStorage; existing localStorage is migrated on first launch. The theme is re-applied from Preferences on start, because WebView localStorage can lose its last write when the app is killed.
- Copy uses the system clipboard (`@capacitor/clipboard`).
- Export file and PNG: written to the app's cache directory and handed to the share sheet (`@capacitor/filesystem` + `@capacitor/share`), since `<a download>` does nothing in a WebView.
- Share: the share sheet with the colours and the `palette.egenesio.com/#…` link.
- Android back: closes the language menu → closes the open sheet (shades, export, image, help) → scrolls back to the top → exits.
- The logo scrolls to the top instead of reloading the app.
- Haptics: medium tap on Generate, light tap on lock, copy, undo/redo and unsave, selection tick while dragging, success on save. Off with `native:haptics = '0'` (Settings comes in Phase 5).

## License

GPL-3.0, see [LICENSE](LICENSE). The web generator in `web/` keeps its own MIT license.
