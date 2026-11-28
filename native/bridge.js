// bridge.js — glue between the web generator and the native app (Capacitor).
// Copied into www/ by scripts/build-web.mjs and loaded as a plain script in
// <head>, before the generator's own scripts. Only exists in the app, never on
// the website. Uses Capacitor.Plugins directly (no bundler).
//
// The web side (colorPaletteGenerator repo) offers:
//   window.PaletteStorage ← read by js/store.js if set before it loads
//   window.PaletteNative  ← hooks called through PalettePlatform.nativeHook:
//                           copy, save, share, state and feedback hooks
//   window.Palette        → info(), generate(), undo(), closeSheet(), toast()…
(function () {
    'use strict';

    var Cap = window.Capacitor;
    if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;

    var P = Cap.Plugins;
    var platform = Cap.getPlatform();
    var root = document.documentElement;

    // Set early so app-only CSS applies before first paint
    // (js/platform.js sets the same value again).
    root.dataset.platform = platform;

    function quiet(promise) {
        if (promise && promise.catch) promise.catch(function () {});
        return promise;
    }

    // -----------------------------------------------------------------
    // Storage: window.PaletteStorage, backed by @capacitor/preferences.
    // The generator reads synchronously, so everything is loaded into memory
    // first (`ready`), then every write goes to memory, to Preferences, and to
    // localStorage as a fast mirror (the theme is read from it before first
    // paint). iOS may clear WebView localStorage; Preferences survives that.
    // -----------------------------------------------------------------
    var MIGRATED = '__palette_migrated';
    var cache = new Map();

    function mirror(fn) {
        try {
            fn(window.localStorage);
        } catch (e) {}
    }
    function persist(promise) {
        if (promise && promise.catch) promise.catch(function (e) {
            console.error('[bridge] Preferences write failed', e);
        });
    }

    function localEntries() {
        var out = [];
        mirror(function (ls) {
            for (var i = 0; i < ls.length; i++) {
                var k = ls.key(i);
                out.push([k, ls.getItem(k)]);
            }
        });
        return out;
    }

    async function loadStorage() {
        var Prefs = P.Preferences;
        var keys = (await Prefs.keys()).keys;

        if (keys.indexOf(MIGRATED) === -1) {
            // First launch with native storage: copy whatever the WebView
            // already had (e.g. an earlier build) into Preferences.
            var entries = localEntries();
            for (var j = 0; j < entries.length; j++) {
                await Prefs.set({ key: entries[j][0], value: entries[j][1] });
            }
            await Prefs.set({ key: MIGRATED, value: '1' });
            keys = (await Prefs.keys()).keys;
        }

        var values = await Promise.all(
            keys.map(function (k) {
                return Prefs.get({ key: k });
            }),
        );
        keys.forEach(function (k, i) {
            if (k !== MIGRATED && values[i].value != null) cache.set(k, values[i].value);
        });

        // Preferences is the source of truth: refresh the localStorage mirror
        mirror(function (ls) {
            cache.forEach(function (v, k) {
                ls.setItem(k, v);
            });
        });
    }

    var ready = loadStorage()
        .catch(function (e) {
            // Fall back to whatever localStorage has, so the generator still starts.
            console.error('[bridge] Preferences load failed, using localStorage', e);
            localEntries().forEach(function (kv) {
                cache.set(kv[0], kv[1]);
            });
        })
        .then(applySavedTheme);

    // The inline script in <head> picks the theme from localStorage before
    // first paint, but WebView localStorage is written lazily and can lose the
    // last change if the app is killed. Preferences has it, so put it back
    // (the splash screen still covers the page at this point).
    function applySavedTheme() {
        var t = cache.get('theme');
        if ((t === 'light' || t === 'dark') && root.getAttribute('data-theme') !== t) {
            root.setAttribute('data-theme', t);
            var metas = document.querySelectorAll('meta[name="theme-color"]');
            for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', t === 'light' ? '#f0eee8' : '#1b1b1b');
        }
    }

    window.PaletteStorage = {
        ready: ready,
        getItem: function (k) {
            return cache.has(k) ? cache.get(k) : null;
        },
        setItem: function (k, v) {
            v = String(v);
            cache.set(k, v);
            mirror(function (ls) {
                ls.setItem(k, v);
            });
            persist(P.Preferences.set({ key: k, value: v }));
        },
        removeItem: function (k) {
            cache.delete(k);
            mirror(function (ls) {
                ls.removeItem(k);
            });
            persist(P.Preferences.remove({ key: k }));
        },
    };

    // -----------------------------------------------------------------
    // Haptics. Off with native:haptics = '0' (Settings, Phase 5).
    // -----------------------------------------------------------------
    var HAPTICS_KEY = 'native:haptics';
    function hapticsEnabled() {
        return window.PaletteStorage.getItem(HAPTICS_KEY) !== '0';
    }
    function haptic(fn) {
        if (!hapticsEnabled() || !P.Haptics) return;
        try {
            quiet(fn(P.Haptics));
        } catch (e) {}
    }
    function tap(style) {
        haptic(function (h) { return h.impact({ style: style || 'LIGHT' }); });
    }

    // -----------------------------------------------------------------
    // Files: the web's <a download> does nothing in a WebView, so exports and
    // the PNG are written to the cache directory and handed to the share sheet
    // (Save to Files / Drive, send to an app…).
    // -----------------------------------------------------------------
    function blobToBase64(blob) {
        return new Promise(function (resolve, reject) {
            var r = new FileReader();
            r.onload = function () {
                var s = String(r.result);
                resolve(s.slice(s.indexOf(',') + 1));
            };
            r.onerror = function () { reject(r.error); };
            r.readAsDataURL(blob);
        });
    }
    function isCancel(e) {
        // the user closed the share sheet: not an error
        return /cancel/i.test(String((e && e.message) || e));
    }
    async function saveFile(blob, name) {
        try {
            var data = await blobToBase64(blob);
            var res = await P.Filesystem.writeFile({ path: name, data: data, directory: 'CACHE' });
            await P.Share.share({ title: name, files: [res.uri] });
        } catch (e) {
            if (isCancel(e)) return;
            console.error('[bridge] save failed', e);
            if (window.Palette) window.Palette.toast('Could not save ' + name);
        }
    }

    window.PaletteNative = {
        hapticsEnabled: hapticsEnabled,
        setHapticsEnabled: function (on) {
            window.PaletteStorage.setItem(HAPTICS_KEY, on ? '1' : '0');
        },

        // replacements for browser features
        copy: function (text) {
            return P.Clipboard.write({ string: String(text) }).then(
                function () { return true; },
                function () { return false; },
            );
        },
        save: function (blob, name) {
            return saveFile(blob, name);
        },
        share: function (o) {
            return P.Share.share({ title: o.title, text: o.text, url: o.url, dialogTitle: o.title }).catch(function (e) {
                if (!isCancel(e)) console.error('[bridge] share failed', e);
            });
        },

        // feedback
        generate: function () { tap('MEDIUM'); },
        lock: function () { tap('LIGHT'); },
        reorder: function () { haptic(function (h) { return h.selectionChanged(); }); },
        copied: function () { tap('LIGHT'); },
        undo: function () { tap('LIGHT'); },
        redo: function () { tap('LIGHT'); },
        saved: function (isSaved) {
            if (isSaved) haptic(function (h) { return h.notification({ type: 'SUCCESS' }); });
            else tap('LIGHT');
            // native/ui.js counts saves for the Ko-fi pop-up
            document.dispatchEvent(new CustomEvent('palette:saved', { detail: { isSaved: isSaved } }));
        },

        // after every render: native/ui.js updates its bars from this
        state: function (info) {
            document.dispatchEvent(new CustomEvent('palette:state', { detail: info }));
        },
    };

    // -----------------------------------------------------------------
    // Android back button:
    //   an app layer open (picker, menu, edit sheet, Saved, Settings) → close it
    //   language menu open → close it
    //   a sheet open (export, image, shades, help) → close it
    //   scrolled down → back to the top
    //   at the top → exit
    // -----------------------------------------------------------------
    function onApp(event, fn) {
        try {
            quiet(P.App.addListener(event, fn));
        } catch (e) {}
    }
    onApp('backButton', function () {
        if (window.PaletteUI && window.PaletteUI.back()) return;
        var menu = document.getElementById('lang-menu');
        if (menu && menu.classList.contains('show')) {
            menu.classList.remove('show');
            var toggle = document.getElementById('lang-toggle');
            if (toggle) toggle.setAttribute('aria-expanded', 'false');
            return;
        }
        if (window.Palette && window.Palette.closeSheet()) return;
        if (window.scrollY > 40) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        P.App.exitApp();
    });
    onApp('resume', function () { syncStatusBar(); });

    // The logo links to "./": on the website that reloads the page, in the
    // app it would reload the whole app. Scroll to the top instead.
    document.addEventListener('click', function (e) {
        var logo = e.target.closest && e.target.closest('.nav__logo');
        if (!logo) return;
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // -----------------------------------------------------------------
    // Status bar follows the in-app theme.
    // Style "DARK" = light icons for dark backgrounds.
    // -----------------------------------------------------------------
    function syncStatusBar() {
        var dark = root.getAttribute('data-theme') !== 'light';
        if (P.StatusBar) quiet(P.StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' }));
        // Android only: colour of the strips behind the system bars on older
        // WebViews (same colours as --bg in native/app.css)
        if (P.WindowBackground) quiet(P.WindowBackground.setColor({ color: dark ? '#1b1b1b' : '#f0eee8' }));
    }
    new MutationObserver(syncStatusBar).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    // -----------------------------------------------------------------
    // Splash screen: hide once the palette has rendered (with a safety net).
    // -----------------------------------------------------------------
    var splashHidden = false;
    function hideSplash() {
        if (splashHidden || !P.SplashScreen) return;
        splashHidden = true;
        // switching away from the splash theme resets the window background
        // and bar styles, so apply ours again afterwards
        quiet(P.SplashScreen.hide({ fadeOutDuration: 200 }))
            .catch(function () {})
            .then(function () { setTimeout(syncStatusBar, 250); });
    }
    function rendered() {
        // js/app.js fills #strip once storage and the language file are loaded
        return new Promise(function (resolve) {
            (function check() {
                var strip = document.getElementById('strip');
                if (strip && strip.children.length) resolve();
                else setTimeout(check, 30);
            })();
        });
    }
    ready
        .then(rendered)
        .then(function () {
            syncStatusBar();
            return document.fonts ? document.fonts.ready : null;
        })
        .then(function () {
            requestAnimationFrame(function () { requestAnimationFrame(hideSplash); });
        });
    setTimeout(hideSplash, 4000);
})();
