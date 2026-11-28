# Running Palette on an iPhone from Linux (xtool)

[xtool](https://github.com/xtool-org/xtool) builds iOS apps on Linux, signs them with your
Apple ID and installs them on an iPhone over USB. This is the way to test the iOS app
(haptics, safe areas, backgrounding) on a real phone without a Mac.

Checked (for color-game-mobile) on 2026-11-22 against xtool **1.24.0** (latest stable) and **2.0.0-beta.1**, on
this machine (Fedora 45, x86_64).

## What xtool can and can't do here

| | xtool | Notes |
|---|---|---|
| Build, sign, install on your iPhone | ✅ | over USB, with `usbmuxd` (already installed) |
| Capacitor 8.6.3 + our 8 plugins | ✅ probably | all SwiftPM packages, same list as `ios/App/CapApp-SPM/Package.swift` |
| Build `ios/App/App.xcodeproj` as it is | ⚠️ 2.0 beta only | on Linux, 2.0 can't compile storyboards or asset catalogs yet, and our project uses both (see "Route A") |
| iOS Simulator | ❌ | macOS only |
| TestFlight / App Store | ❌ | still the Xcode project, on a Mac or the macOS CI runner |

So xtool is a **testing path** next to the Xcode project. It doesn't replace it, and release
builds still come from Xcode.

## 1. Your part (I can't do these)

1. **iPhone**
   - Connect it with a USB cable and tap **Trust** on the phone.
   - Turn on Developer Mode: Settings → Privacy & Security → Developer Mode. The iPhone restarts.
2. **Apple ID**, which you choose when you run `xtool setup`:
   - **Free Apple ID ("Password" login).** Works now but uses Apple's private APIs, so xtool
     suggests a throwaway Apple ID. Builds expire after **7 days**, and you can have 3
     sideloaded apps at a time.
   - **Paid Developer Program ("API Key" login).** Recommended once you're enrolled. Create a
     **Team Key** with the **App Manager** role in App Store Connect → Users and Access →
     Integrations. The `.p8` file stays outside the repo (`*.p8` is in `.gitignore`).
   - Either way, you type the credentials yourself.
3. **Xcode 27.1**
   - Download `Xcode.xip` from <https://developer.apple.com/download/all/?q=Xcode> in your
     browser. It needs your Apple ID and you have to accept Apple's licence.
   - xtool only extracts the iOS SDK from it. Note where you saved it.
   - Use 27.1, the version xtool's docs name.
4. **Disk space:** about 3 GB for Swift and about 15 GB while the SDK is extracted (you have 374 GB free).

## 2. Install (you run these)

**Swift 6.4.** This uses swiftly, swift.org's installer, which supports Fedora. If anything
differs, follow <https://swift.org/install/linux>.

```bash
curl -fLO "https://download.swift.org/swiftly/linux/swiftly-$(uname -m).tar.gz"
```

```bash
tar zxf "swiftly-$(uname -m).tar.gz" && ./swiftly init
```

Open a new terminal, then:

```bash
swiftly install 6.4 && swift --version
```

**USB tools (optional).** `ideviceinfo` shows whether the iPhone is seen:

```bash
sudo dnf install libimobiledevice-utils
```

**xtool** (an AppImage; `fuse-libs` is already installed):

```bash
curl -fL "https://github.com/xtool-org/xtool/releases/download/1.24.0/xtool-$(uname -m).AppImage" -o ~/.local/bin/xtool
```

```bash
chmod +x ~/.local/bin/xtool && xtool --help
```

**Sign in and add the SDK.** This asks for the login mode and the `Xcode.xip` path:

```bash
xtool setup
```

```bash
xtool devices
```

Your iPhone should be listed. If it isn't, unlock it, replug it, and check `ideviceinfo`.

## 3. Route B (recommended): `ios-xtool/`, a small SwiftPM app next to the Xcode project

xtool 1.x builds a **SwiftPM package**, not an `.xcodeproj`. So the app has a second, tiny
iOS wrapper in `ios-xtool/` that uses the same web files and the same Capacitor packages.
Nothing changes for `ios/App` or Android. The scaffold is in the repo but **has never been
built**: there's no Swift toolchain on this machine yet.

```
ios-xtool/
  Package.swift        # one library product "Palette" (xtool builds it as the app);
                       #   depends on ../ios/App/CapApp-SPM, the package `cap sync ios`
                       #   writes, so Capacitor and plugin versions always match Xcode's
  xtool.yml            # bundleID com.egenesio.palette.dev, Info.plist, icon, resources
  Info.plist           # merged over xtool's defaults: display name, version, scene
                       #   manifest without storyboards, orientations, status bar
  Sources/Palette/
    AppDelegate.swift  # @main; same as the Xcode one
    SceneDelegate.swift# copy of ios/App/App/SceneDelegate.swift (window built in code)
  Resources/           # git-ignored, filled by scripts/xtool-prep.mjs:
    public/            #   ← ios/App/App/public (www/ plus Capacitor's cordova files)
    capacitor.config.json, config.xml  ← ios/App/App (packageClassList lists the 8 plugins)
    Splash.png         #   ← assets/splash.png, for the SplashScreen plugin
```

Scripts:

| Command | Does |
|---|---|
| `npm run ios:xtool:prep` | web build, `cap sync ios`, fills `ios-xtool/Resources/`. Works on this machine now and refuses a `PREVIEW` build |
| `npm run ios:xtool` | the above, then `xtool dev` in `ios-xtool/` (build, sign, install, launch) |

Why these choices:

- **Bundle ID `com.egenesio.palette.dev`, not the real one.** An App ID registered with a
  free Apple ID belongs to that personal team, and it could block `com.egenesio.palette`
  when you register it later in your paid account. The `.dev` ID also lets it sit next to a
  TestFlight build.
- **Icon:** `iconPath: ../assets/icon-only.png`, the opaque 1024 px icon from `npm run assets`.
- **Version:** `Info.plist` says 1.0 (1). Bump it by hand along with `android/app/build.gradle`
  if you care which build is on the phone.

### First run

```bash
npm run ios:xtool
```

The first build downloads `capacitor-swift-pm` and takes a few minutes. If it fails, the
"Risks" section below lists the likely causes. Paste me the error and I'll fix the scaffold.

## Route A (later): xtool 2.0 building `ios/App/App.xcodeproj`

xtool 2.0 ([#449](https://github.com/xtool-org/xtool/pull/449), beta since 2026-11-16) can
build Xcode projects directly, which would make Route B unnecessary. On Linux it doesn't yet
compile:

- **Storyboards:** `Info.plist` names `Main` and `LaunchScreen`, so the app would look for
  files that were never compiled.
- **Asset catalogs:** `Assets.xcassets` holds the app icon and the light/dark `Splash` images.

Working around that would mean changing the release project. Recheck when 2.0 is stable or
adds those tools; then it's worth a try with `xtool dev` in `ios/App`.

## 4. What to test on the phone

These are the iOS checks from `docs/IOS-TODO.md`, plus the ones Android couldn't cover:

- [ ] Launches; the splash hides once the colour bands appear.
- [ ] **Haptics:**
  - medium tap on Generate, light tap on lock, copy and undo, a tick while dragging, success on save;
  - the toggle in Settings turns them off.
- [ ] **Shake to generate:** turning it on asks for motion access once; a shake makes a new palette,
      and nothing happens while a sheet is open.
- [ ] Safe areas: the top bar sits below the Dynamic Island, and the bottom bar and hint sit above the home indicator.
- [ ] Status bar icons flip with the theme (System / Light / Dark).
- [ ] Tap a hex: it's on the clipboard (paste in Notes). Tap a band: Edit colour opens; the sliders move the band live.
- [ ] Hold a band and drag it: it reorders, and the page doesn't scroll.
- [ ] Export › Save or send file and Save image (PNG): the share sheet has the file; Save to Files works.
- [ ] Image chip: the photo picker opens (with the permission text from `Info.plist`) and the palette is extracted.
- [ ] Force-quit, then reopen: palette, locks, saved palettes, theme, accent and language are kept (Preferences storage).
- [ ] The website and Ko-fi links in Settings open in Safari.
- [ ] No text selection or callout on long-press (except the export code and the hex field), and no rubber-band bounce.

## Risks to check first

1. **Importing Capacitor through `CapApp-SPM`.** `AppDelegate.swift` imports `Capacitor`,
   which comes in through the `CapApp-SPM` product, just as the Xcode app does. If SwiftPM
   refuses that import, add `capacitor-swift-pm` (same exact version) as a direct
   dependency in `Package.swift`.
2. **Capacitor's binary frameworks.** `capacitor-swift-pm` ships `Capacitor.xcframework`
   and `Cordova.xcframework`. Embedding them under xtool is the main unknown. If it fails,
   Capacitor can be built from the sources in `node_modules/@capacitor/ios`, at the cost of
   more setup.
3. **Plugin registration.** Capacitor finds plugins by class name from `packageClassList`.
   The classes must be linked and not stripped. If a plugin reports "not implemented", that's
   the cause.
4. **Splash in dark mode.** A loose `Splash.png` has no dark variant, so with dark mode the
   splash flashes the light image. That's acceptable for testing, and the Xcode build is unaffected.
5. **Launch screen colour.** `UILaunchScreen` background colours come from an asset
   catalog, so the screen before the splash uses the system default background.
6. **Free Apple ID limits.** Builds expire after 7 days, you can have 3 apps, and the APIs are
   private. That's fine for testing, not for anyone else's phone.

## Secrets

xtool keeps its login outside the repo, in its own config in your home folder. Nothing from
`xtool setup` goes into git. Keep an App Store Connect `.p8` key in `~/keys/` next to the
upload keystore.
