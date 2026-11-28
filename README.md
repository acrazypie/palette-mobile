# palette-mobile

iOS and Android apps for [Palette](https://github.com/acrazypie/colorPaletteGenerator), the colour palette generator, built with Capacitor.
The generator itself will live in the `web/` submodule and is never edited from here.

> **Status: planning.** This repo only holds docs for now. The plan is in [`docs/PLAN.md`](docs/PLAN.md);
> it follows the same shape as [color-game-mobile](https://github.com/acrazypie/color-game-mobile)
> and [sudoku-mobile](https://github.com/acrazypie/sudoku-mobile).

## Planned setup

```bash
git clone --recurse-submodules <this repo>
npm ci
```

## Planned commands

| Command | What it does |
|---|---|
| `npm run build` | copies the generator from `web/` into `www/` and injects `native/` |
| `npm run sync` | build + `cap sync` (copies into the native projects) |
| `npm run android` | sync + open Android Studio |
| `npm run ios` | sync + open Xcode (macOS only) |
| `npm run ios:xtool` | build and install on a USB iPhone from Linux with xtool |
| `WEB_DIR=../colorPaletteGenerator npm run sync` | build from a local, unpushed web checkout |
| `PREVIEW=ios npm run build` | app UI in a desktop browser with a fake Capacitor |
| `npm run assets` | regenerate all icons and splash screens from `scripts/make-assets.mjs` |
| `npm test` | checks the in-app update rules |

## Planned layout

- `web/` — the generator (submodule, public repo)
- `scripts/build-web.mjs` — the copy step (no bundler); ships `index.html`, `css/`, `js/`, `lang/`, `fonts/`, `icons/` only
- `scripts/make-assets.mjs` — draws the app icon into `assets/` for `capacitor-assets`
- `scripts/preview-stub.js` — fake Capacitor for `PREVIEW` builds
- `native/bridge.js` — storage (Preferences), haptics, clipboard, share, file export, back button, status bar, splash
- `native/ui.js` — app-only markup hooks: top/bottom bars, Settings, sheets
- `native/strings.js` — app-only strings in the generator's 6 languages
- `native/updates.js` — in-app updates on Android from GitHub releases (ported from color-game-mobile)
- `native/app.css` — app-only CSS, scoped to `html[data-platform="ios|android"]`
- `docs/` — plan, iOS notes, mockups
- `store/` — Play Store listing and graphics
- `.github/workflows/` — debug APK on push, signed APK/AAB on a `v*` tag
- `android/`, `ios/` — generated native projects (committed)

## License

GPL-3.0, see [LICENSE](LICENSE). The web generator in `web/` keeps its own MIT license.
