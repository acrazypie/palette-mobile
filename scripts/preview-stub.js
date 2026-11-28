// preview-stub.js — fakes the Capacitor runtime so the app build can be
// previewed in a desktop browser (PREVIEW=ios|android npm run build).
// Never shipped: only injected by build-web.mjs when PREVIEW is set.
// Plugins are added here as native/bridge.js starts using them (Phase 3).
(function () {
    var platform = document.currentScript.dataset.platform || 'ios';
    var ok = function (v) { return Promise.resolve(v); };
    var PREFIX = 'preview-prefs:';
    var listeners = {};
    window.Capacitor = {
        isNativePlatform: function () { return true; },
        getPlatform: function () { return platform; },
        Plugins: {
            Preferences: {
                keys: function () {
                    var out = [];
                    for (var i = 0; i < localStorage.length; i++) {
                        var k = localStorage.key(i);
                        if (k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length));
                    }
                    return ok({ keys: out });
                },
                get: function (o) { return ok({ value: localStorage.getItem(PREFIX + o.key) }); },
                set: function (o) { localStorage.setItem(PREFIX + o.key, o.value); return ok(); },
                remove: function (o) { localStorage.removeItem(PREFIX + o.key); return ok(); },
            },
            Haptics: {
                impact: function (o) { console.log('[haptic] impact', o && o.style); return ok(); },
                notification: function (o) { console.log('[haptic] notification', o && o.type); return ok(); },
                selectionChanged: function () { console.log('[haptic] selection'); return ok(); },
            },
            Clipboard: {
                write: function (o) { console.log('[clipboard]', o.string); return ok(); },
            },
            Filesystem: {
                writeFile: function (o) {
                    console.log('[filesystem] write', o.path, (o.data || '').length + ' chars');
                    return ok({ uri: 'file:///preview/' + o.path });
                },
            },
            // in-app updates: pretend to download, never installs anything
            ApkInstaller: {
                canInstall: function () { return ok({ allowed: true }); },
                openInstallSettings: function () { console.log('[updates] open install settings'); return ok(); },
                addListener: function (e, fn) { (listeners['apk:' + e] = listeners['apk:' + e] || []).push(fn); return ok({ remove: function () {} }); },
                install: function (o) {
                    console.log('[updates] install', o.fileName, o.sha256);
                    return new Promise(function (resolve) {
                        var got = 0;
                        var t = setInterval(function () {
                            got += 1000000;
                            (listeners['apk:progress'] || []).forEach(function (f) { f({ received: got, total: 4000000 }); });
                            if (got >= 4000000) { clearInterval(t); resolve({ started: true }); }
                        }, 300);
                    });
                },
            },
            Share: { share: function (o) { console.log('[share]', o.title, o.text, o.url || o.files); return ok({}); } },
            StatusBar: { setStyle: function () { return ok(); } },
            SplashScreen: { hide: function () { return ok(); } },
            App: {
                addListener: function (e, fn) { (listeners[e] = listeners[e] || []).push(fn); return ok({ remove: function () {} }); },
                exitApp: function () { console.log('[app] exitApp'); },
                getInfo: function () { return ok({ version: '1.0', build: '1' }); },
            },
        },
    };
    // simulate the Android back button from the console: __back()
    window.__back = function () { (listeners.backButton || []).forEach(function (f) { f({}); }); };
    // fake safe areas so layouts can be checked: an iPhone notch + home indicator
    var s = document.createElement('style');
    s.textContent = platform === 'ios'
        ? ':root{--preview-top:59px;--preview-bottom:34px}'
        : ':root{--preview-top:28px;--preview-bottom:24px}';
    document.head.appendChild(s);
})();
