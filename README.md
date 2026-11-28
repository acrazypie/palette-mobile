# palette-mobile

iOS and Android apps for [Palette](https://github.com/acrazypie/colorPaletteGenerator), the colour palette generator, built with Capacitor.
The generator itself will live in the `web/` submodule and is never edited from here.

> **Status: Phase 1 done (scaffold).** The generator runs unchanged inside the app on Android.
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
| `npm run build` | copies the generator from `web/` into `www/` (and injects `native/` once it exists) |
| `npm run sync` | build + `cap sync` (copies into the native projects) |
| `npm run android` | sync + open Android Studio |
| `npm run ios` | sync + open Xcode (macOS only) |
| `WEB_DIR=../colorPaletteGenerator npm run sync` | build from a local, unpushed web checkout |
| `PREVIEW=ios npm run build` | app UI in a desktop browser with a fake Capacitor (`python3 -m http.server -d www`); run `npm run build` again before syncing |

Update the generator: `git submodule update --remote web && git add web && git commit`.

Planned for later phases: `npm run ios:xtool` (iPhone from Linux), `npm run assets` (icons and
splash from `scripts/make-assets.mjs`), `npm test` (in-app update rules).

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
- `android/`, `ios/` — generated native projects (committed), app id `com.egenesio.palette`

Planned:

- `scripts/make-assets.mjs` — draws the app icon into `assets/` for `capacitor-assets`
- `native/bridge.js` — storage (Preferences), haptics, clipboard, share, file export, back button, status bar, splash
- `native/ui.js` — app-only markup hooks: top/bottom bars, Settings, sheets
- `native/strings.js` — app-only strings in the generator's 6 languages
- `native/updates.js` — in-app updates on Android from GitHub releases (ported from color-game-mobile)
- `native/app.css` — app-only CSS, scoped to `html[data-platform="ios|android"]`
- `docs/` — plan, iOS notes, mockups
- `store/` — Play Store listing and graphics
- `.github/workflows/` — debug APK on push, signed APK/AAB on a `v*` tag

## License

GPL-3.0, see [LICENSE](LICENSE). The web generator in `web/` keeps its own MIT license.
