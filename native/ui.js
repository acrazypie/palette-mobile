// ui.js — the app's own interface around the generator (Phase 5), following
// docs/mockups. Loaded after js/theme.js (deferred), so it runs before the
// generator's js/app.js module: it waits for window.Palette before building.
//
// What it does, in short:
//   - app bars (iOS: glass capsules + floating bottom bar; Android: top app bar,
//     bottom app bar + extended FAB) replace the website's nav, toolbar, footer
//   - one row of chips: base colour, harmony, count, photo, vision; the
//     generator's own <select> and stepper are moved in, so they keep working
//   - colour bands: tap the hex to copy (the generator's), tap the band to edit,
//     hold to drag (forwards to the generator's drag handle)
//   - Edit colour sheet (hex, HSL sliders, shades, contrast) drives the
//     swatch's own hidden <input type=color>, so history and saving work as on
//     the website; Cancel reverts, which leaves no history entry
//   - Saved page (the generator's saved list, moved), Settings, pickers
//   - accent colour (ten, mandarin by default), appearance, shake to generate
// Everything the generator does stays in the generator; this file only calls
// window.Palette and clicks the generator's own controls.
(function () {
    'use strict';

    var root = document.documentElement;
    var platform = root.dataset.platform;
    if (platform !== 'ios' && platform !== 'android') return;
    var IOS = platform === 'ios';
    var store = window.PaletteStorage || window.localStorage;
    var A = window.PaletteStrings ? window.PaletteStrings.t : function (k) { return k; };

    // modules shared with js/app.js (same URLs → same instances; a classic
    // script resolves import() against its own URL, hence ../js/)
    var M = {};
    var modules = Promise.all([import('../js/lang.js'), import('../js/colors.js'), import('../js/palette.js')]).then(function (m) {
        M.lang = m[0];
        M.colors = m[1];
        M.palette = m[2];
    });
    function T(key, vars) {
        return M.lang ? M.lang.t(key, vars) : key;
    }

    function $(s, r) { return (r || document).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function el(html) {
        var d = document.createElement('div');
        d.innerHTML = html.trim();
        return d.firstElementChild;
    }
    function esc(s) {
        return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    }
    function native() { return window.PaletteNative || {}; }
    function tap() { if (native().copied) native().copied(); }

    // ─── icons (same set as docs/mockups/src/make.mjs) ───────────────────
    var P = {
        undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
        redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
        gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
        stack: 'M12 3 2 8l10 5 10-5-10-5ZM2 13l10 5 10-5M2 18l10 5 10-5',
        heart: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z',
        share: 'M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
        code: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
        lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
        unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 7.9-1',
        camera: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3ZM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
        eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
        chev: 'm9 18 6-6-6-6',
        down: 'm6 9 6 6 6-6',
        close: 'M18 6 6 18M6 6l12 12',
        shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
        copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
        more: 'M12 5h.01M12 12h.01M12 19h.01',
        back: 'M19 12H5M12 19l-7-7 7-7',
        check: 'M20 6 9 17l-5-5',
        trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
        sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5 5 3.5 3.5M20.5 20.5 19 19M5 19l-1.5 1.5M20.5 3.5 19 5M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
        vibrate: 'M8 4h8v16H8zM4 8v8M20 8v8',
        phone: 'M7 2h10v20H7zM11 18h2',
        globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
        type: 'M4 7V4h16v3M9 20h6M12 4v16',
        coffee: 'M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 2v3M10 2v3M14 2v3',
        link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
        image: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM21 15l-5-5L5 21',
        refresh: 'M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5',
        palette: 'M12 22a10 10 0 1 1 10-10c0 2.5-2 3.5-4 3.5h-2a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22ZM7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01M17 11.5h.01',
    };
    function icon(name, size, fill) {
        size = size || 22;
        return '<svg class="app-i' + (fill ? ' app-i--fill' : '') + '" width="' + size + '" height="' + size +
            '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
            P[name] + '"/></svg>';
    }
    // data-a = app string key for aria-label, data-t = generator string key
    function btn(act, ic, label, cls, extra) {
        return '<button type="button" class="' + (cls || '') + '" data-act="' + act + '" data-a-label="' + label + '"' + (extra || '') + '>' + icon(ic) + '</button>';
    }

    // ─── accent: Slate's ten, with mandarin (Palette's own) in apricot's place
    var ACCENT_KEY = 'native:accent';
    var ACCENTS = [
        ['mandarin', '#ff9466', '#c2410c'],
        ['teal', '#6bb6a3', '#2e7266'],
        ['lime', '#d4ee5e', '#5a7000'],
        ['violet', '#bb86fc', '#6a3fb8'],
        ['amber', '#e0b84c', '#7f5d00'],
        ['sage', '#8bc48a', '#2f7a34'],
        ['pink', '#e58fb4', '#a8346a'],
        ['coral', '#f0785a', '#a34a30'],
        ['periwinkle', '#8fa8ff', '#3f55b8'],
        ['chalk', '#f0eee8', '#1b1b1b'],
    ];
    var accentCss = document.createElement('style');
    accentCss.textContent = ACCENTS.slice(1).map(function (a) {
        var sel = 'html[data-platform][data-accent="' + a[0] + '"]';
        return sel + ' { --accent: ' + a[1] + '; }\n' + sel + '[data-theme="light"] { --accent: ' + a[2] + '; }';
    }).join('\n') +
        // chalk is near the background, so its text has to flip
        '\nhtml[data-platform][data-accent="chalk"] { --accent-ink: #1b1b1b; }' +
        '\nhtml[data-platform][data-accent="chalk"][data-theme="light"] { --accent-ink: #f0eee8; }';
    document.head.appendChild(accentCss);
    function accent() {
        var v = store.getItem(ACCENT_KEY);
        return ACCENTS.some(function (a) { return a[0] === v; }) ? v : 'mandarin';
    }
    function applyAccent() {
        var v = accent();
        if (v === 'mandarin') delete root.dataset.accent;
        else root.dataset.accent = v;
    }
    // the app's storage loads asynchronously (native/bridge.js); the splash
    // screen still covers the page until it has, so apply once it is ready
    applyAccent();
    Promise.resolve(store.ready).then(applyAccent);

    // ─── appearance: System (no saved theme) / Light / Dark ──────────────
    var BG = { dark: '#1b1b1b', light: '#f0eee8' };
    var media = window.matchMedia('(prefers-color-scheme: light)');
    function appearance() {
        var v = store.getItem('theme');
        return v === 'light' || v === 'dark' ? v : 'system';
    }
    function setTheme(t) {
        root.setAttribute('data-theme', t);
        $$('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', BG[t]); });
    }
    function applyAppearance() {
        var v = appearance();
        setTheme(v === 'system' ? (media.matches ? 'light' : 'dark') : v);
    }
    media.addEventListener('change', function () { if (appearance() === 'system') applyAppearance(); });

    // ─── layers: sheets, pages, pickers, menu; the back button closes the top one
    var stack = [];
    function openLayer(layer) {
        if (stack.indexOf(layer) !== -1) return;
        stack.push(layer);
        layer.hidden = false;
        document.body.classList.add('app-layer-open');
        void layer.offsetWidth; // start the transition from the closed state
        layer.classList.add('open');
    }
    function closeLayer(layer) {
        var at = stack.indexOf(layer);
        if (at === -1) return;
        stack.splice(at, 1);
        if (layer.onclose) layer.onclose();
        layer.classList.remove('open');
        setTimeout(function () {
            if (stack.indexOf(layer) === -1) layer.hidden = true;
        }, 320);
        if (!stack.length) document.body.classList.remove('app-layer-open');
    }
    function layer(kind, html) {
        var l = el('<div class="app-layer app-layer--' + kind + '" hidden><div class="app-scrim"></div><section class="app-panel" role="dialog" aria-modal="true">' + html + '</section></div>');
        $('.app-scrim', l).addEventListener('click', function () { closeLayer(l); });
        document.body.appendChild(l);
        return l;
    }

    // ─── generic picker (iOS: small sheet; Android: dialog) ──────────────
    var picker = layer('picker', '<h2 class="app-picker__title"></h2><div class="app-picker__list" role="radiogroup"></div>' +
        (IOS ? '' : '<div class="app-picker__actions"><button type="button" class="app-text-btn" data-act="picker-cancel" data-a="cancel"></button></div>'));
    function openPicker(title, options, current, onPick) {
        $('.app-picker__title', picker).textContent = title;
        var list = $('.app-picker__list', picker);
        list.innerHTML = options.map(function (o) {
            var on = o.value === current;
            return '<button type="button" class="app-picker__opt" role="radio" aria-checked="' + on + '" data-value="' + esc(o.value) + '">' +
                '<span class="app-radio"></span><span>' + esc(o.label) + '</span>' + (IOS && on ? icon('check', 20) : '') + '</button>';
        }).join('');
        list.onclick = function (e) {
            var b = e.target.closest('.app-picker__opt');
            if (!b) return;
            closeLayer(picker);
            onPick(b.dataset.value);
        };
        openLayer(picker);
    }

    // ─── build ──────────────────────────────────────────────────────────
    function build() {
        var body = document.body;
        body.classList.add('app-shell');

        // top bar
        var top = IOS
            ? '<header class="app-top">' +
                '<div class="app-cap">' + btn('undo', 'undo', 'undo') + '<i class="app-sep"></i>' + btn('redo', 'redo', 'redo') + '</div>' +
                '<span class="app-title">Palette</span>' +
                '<div class="app-cap">' + btn('saved', 'stack', 'saved') + '<i class="app-sep"></i>' + btn('settings', 'gear', 'settings') + '</div>' +
              '</header>'
            : '<header class="app-top">' +
                '<span class="app-title">Palette</span>' +
                '<div class="app-actions">' + btn('undo', 'undo', 'undo') + btn('redo', 'redo', 'redo') + btn('saved', 'stack', 'saved') + btn('menu', 'more', 'more') + '</div>' +
              '</header>';
        body.insertBefore(el(top), body.firstChild);

        // chips: base colour, the generator's own harmony <select> and stepper, photo, vision
        var ctl = el('<div class="app-ctl"><button type="button" class="app-chip app-chip--base" data-act="base"><i class="app-dot"></i><span class="app-base-hex"></span></button></div>');
        var selectWrap = $('.select-wrap');
        var stepper = $('.stepper');
        selectWrap.classList.add('app-chip', 'app-chip--select');
        stepper.classList.add('app-chip', 'app-chip--step');
        $('#count-dec').innerHTML = icon('down', 16).replace(P.down, 'M5 12h14');
        $('#count-inc').innerHTML = icon('down', 16).replace(P.down, 'M12 5v14M5 12h14');
        ctl.appendChild(selectWrap);
        ctl.appendChild(stepper);
        ctl.appendChild(el('<button type="button" class="app-chip app-chip--icon" data-act="image" data-a-label="photo">' + icon('camera', 18) + '</button>'));
        ctl.appendChild(el('<button type="button" class="app-chip app-chip--icon" data-act="vision">' + icon('eye', 18) + '</button>'));
        var main = $('#main');
        main.insertBefore(ctl, main.firstChild);

        // bottom bar
        var bottom = IOS
            ? '<div class="app-bottom">' +
                btn('save', 'heart', 'save', 'app-round app-save') +
                '<button type="button" class="app-generate" data-act="generate">' + icon('shuffle', 20) + '<span data-t="generate"></span></button>' +
                btn('export', 'share', 'export', 'app-round') +
              '</div><p class="app-hint" data-a="hint"></p>'
            : '<div class="app-bottom">' +
                btn('save', 'heart', 'save', 'app-act app-save') +
                btn('export', 'code', 'export', 'app-act') +
                btn('share', 'share', 'share', 'app-act') +
                '<button type="button" class="app-fab" data-act="generate">' + icon('shuffle', 22) + '<span data-t="generate"></span></button>' +
              '</div>';
        body.appendChild(el('<div class="app-bottom-wrap">' + bottom + '</div>'));

        // Android overflow menu
        if (!IOS) {
            var menu = layer('menu',
                '<button type="button" class="app-menu__item" data-act="settings" data-a="settings"></button>' +
                '<button type="button" class="app-menu__item" data-act="copy-all" data-a="copy-all"></button>');
            menu.classList.add('app-menu');
            ui.menu = menu;
        }

        buildExport();
        buildEdit();
        buildSaved();
        buildSettings();
        buildKofi();

        // one listener for every data-act button the app adds
        document.addEventListener('click', onAct);
    }
    var ui = {};

    function onAct(e) {
        var b = e.target.closest('[data-act]');
        if (!b || b.disabled) return;
        var P_ = window.Palette;
        switch (b.dataset.act) {
            case 'undo': P_.undo(); break;
            case 'redo': P_.redo(); break;
            case 'generate': P_.generate(); break;
            case 'save': P_.toggleSave(); break;
            case 'share': P_.share(); break;
            case 'export': P_.openExport(); break;
            case 'image': P_.openImage(); break;
            case 'base': openEdit('base'); break;
            case 'vision': openVision(); break;
            case 'saved': openSaved(); break;
            case 'settings': if (ui.menu) closeLayer(ui.menu); openSettings(); break;
            case 'menu': openLayer(ui.menu); break;
            case 'copy-all': closeLayer(ui.menu); P_.copyAll(); break;
            case 'picker-cancel': closeLayer(picker); break;
            default: return;
        }
    }

    // ─── export sheet: the generator's, with list rows instead of buttons ─
    function buildExport() {
        var sheet = $('#export-sheet');
        var rows = el('<div class="app-list">' +
            '<button type="button" class="app-row" data-click="#export-copy">' + icon('copy', 20) + '<span data-t="copy-code"></span></button>' +
            '<button type="button" class="app-row" data-click="#export-file">' + icon('share', 20) + '<span data-a="save-file"></span><small class="app-file"></small></button>' +
            '<button type="button" class="app-row" data-click="#export-png">' + icon('image', 20) + '<span data-a="save-png"></span><small>1600 × 900</small></button>' +
            '<button type="button" class="app-row" data-act="share">' + icon('link', 20) + '<span data-a="share-link"></span><small>palette.egenesio.com</small></button>' +
            '</div>');
        sheet.appendChild(rows);
        rows.addEventListener('click', function (e) {
            var r = e.target.closest('[data-click]');
            if (r) $(r.dataset.click).click();
        });
    }

    // ─── edit colour sheet ───────────────────────────────────────────────
    var edit = { mode: null, i: -1, orig: null, hex: null, pending: false };
    function buildEdit() {
        var head = IOS
            ? '<div class="app-head">' + btn('edit-lock', 'unlock', 'lock', 'app-round app-round--sm app-edit-lock') +
              '<h2 class="app-head__title app-edit-title"></h2>' + btn('edit-done', 'close', 'done', 'app-round app-round--sm') + '</div>'
            : '<div class="app-head"><h2 class="app-head__title app-edit-title"></h2>' +
              btn('edit-lock', 'unlock', 'lock', 'app-icon-btn app-edit-lock') + btn('edit-remove', 'trash', 'remove', 'app-icon-btn app-edit-remove') + '</div>';
        var slider = function (k) {
            return '<label class="app-slider"><span class="app-slider__head"><span data-a="' + k + '"></span><b class="app-val-' + k + '"></b></span>' +
                '<input type="range" class="app-range app-range--' + k + '" min="0" max="' + (k === 'hue' ? 360 : 100) + '" step="1"></label>';
        };
        var sheet = layer('sheet', (IOS ? '<div class="app-grabber"></div>' : '<div class="app-handle"></div>') + head +
            '<div class="app-edit">' +
            '<div class="app-edit__preview"><b class="app-edit__hex"></b><span class="app-edit__name"></span></div>' +
            '<label class="app-field">' + icon('type', 18) + '<input class="app-edit__input" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" inputmode="text"><span>HEX</span></label>' +
            slider('hue') + slider('saturation') + slider('lightness') +
            '<h3 class="app-sec" data-t="shades-title"></h3><div class="app-shades"></div>' +
            '<div class="app-contrast"><span><i style="background:#fff"></i><span data-a="on-white"></span> <b class="app-cw"></b></span>' +
            '<span><i style="background:#111"></i><span data-a="on-black"></span> <b class="app-cb"></b></span></div>' +
            '</div>' +
            '<div class="app-sheet-actions">' +
            (IOS ? '<button type="button" class="app-quiet app-danger app-edit-remove" data-act-edit="remove">' + icon('trash', 18) + '<span data-t="remove"></span></button>'
                : '<button type="button" class="app-text-btn" data-act-edit="cancel" data-a="cancel"></button>') +
            '<button type="button" class="app-primary" data-act-edit="done" data-a="done"></button></div>');
        sheet.classList.add('app-edit-sheet');
        ui.edit = sheet;
        sheet.onclose = commitEdit;

        sheet.addEventListener('click', function (e) {
            var b = e.target.closest('[data-act-edit], [data-act^="edit-"]');
            if (!b) {
                var sh = e.target.closest('.app-shades i');
                if (sh) setEditHex(sh.dataset.hex, true);
                return;
            }
            e.stopPropagation();
            var a = b.dataset.actEdit || b.dataset.act.slice(5);
            if (a === 'done') closeLayer(sheet);
            else if (a === 'cancel') { setEditHex(edit.orig, false); closeLayer(sheet); }
            else if (a === 'lock') toggleLockFromEdit();
            else if (a === 'remove') removeFromEdit();
        });
        $$('.app-range', sheet).forEach(function (r) {
            r.addEventListener('input', function () {
                var h = +$('.app-range--hue', sheet).value;
                var s = +$('.app-range--saturation', sheet).value;
                var l = +$('.app-range--lightness', sheet).value;
                setEditHex(M.colors.hslToHex({ h: h, s: s, l: l }), true, r);
            });
        });
        var input = $('.app-edit__input', sheet);
        input.addEventListener('change', function () {
            var hex = M.colors.normalizeHex(input.value);
            if (hex) setEditHex(hex, true);
            else input.value = edit.hex;
        });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') input.blur(); });
    }
    function editInput() {
        return edit.mode === 'base' ? $('#base-color') : $('.sw[data-i="' + edit.i + '"] input[type="color"]');
    }
    function openEdit(i) {
        if (!M.colors) return;
        var info = window.Palette.info();
        edit.mode = i === 'base' ? 'base' : 'colour';
        edit.i = edit.mode === 'base' ? -1 : i;
        edit.orig = edit.mode === 'base' ? $('#base-hex').value.toUpperCase() : info.colors[i];
        edit.pending = false;
        var sheet = ui.edit;
        sheet.classList.toggle('is-base', edit.mode === 'base');
        $('.app-edit-title', sheet).textContent = A(edit.mode === 'base' ? 'edit-base' : 'edit-colour');
        $$('.app-edit-remove', sheet).forEach(function (b) { b.disabled = !info.canRemove; });
        paintLock();
        paintEdit(edit.orig);
        openLayer(sheet);
    }
    function paintLock() {
        if (edit.mode !== 'colour') return;
        var locked = !!window.Palette.info().locked[edit.i];
        $$('.app-edit-lock', ui.edit).forEach(function (b) {
            b.innerHTML = icon(locked ? 'lock' : 'unlock', 20);
            b.classList.toggle('on', locked);
            b.setAttribute('aria-pressed', String(locked));
            b.setAttribute('aria-label', T(locked ? 'unlock' : 'lock'));
        });
    }
    function paintEdit(hex, skipRange) {
        var C = M.colors;
        var sheet = ui.edit;
        edit.hex = hex;
        var inkHex = C.bestInk(hex).ink;
        var pv = $('.app-edit__preview', sheet);
        pv.style.background = hex;
        pv.style.color = inkHex;
        $('.app-edit__hex', sheet).textContent = hex;
        $('.app-edit__name', sheet).textContent = C.colorName(hex);
        var input = $('.app-edit__input', sheet);
        if (document.activeElement !== input) input.value = hex.slice(1);
        var hsl = C.hexToHsl(hex);
        var h = Math.round(hsl.h), s = Math.round(hsl.s), l = Math.round(hsl.l);
        [['hue', h, h + '°'], ['saturation', s, s + '%'], ['lightness', l, l + '%']].forEach(function (x) {
            var r = $('.app-range--' + x[0], sheet);
            if (r !== skipRange) r.value = x[1];
            $('.app-val-' + x[0], sheet).textContent = x[2];
        });
        var hs = +$('.app-range--hue', sheet).value;
        var ss = +$('.app-range--saturation', sheet).value;
        var ls = +$('.app-range--lightness', sheet).value;
        $('.app-range--saturation', sheet).style.setProperty('--track', 'linear-gradient(90deg, hsl(' + hs + ' 0% ' + ls + '%), hsl(' + hs + ' 100% ' + ls + '%))');
        $('.app-range--lightness', sheet).style.setProperty('--track', 'linear-gradient(90deg, #000, hsl(' + hs + ' ' + ss + '% 50%), #fff)');
        var steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
        $('.app-shades', sheet).innerHTML = M.palette.shadesOf(hex).map(function (c, k) {
            var near = Math.abs(C.hexToHsl(c).l - hsl.l) < 4.4;
            return '<i data-hex="' + c + '" class="' + (near ? 'cur' : '') + '" style="background:' + c + ';color:' + C.bestInk(c).ink + '"><small>' + steps[k] + '</small></i>';
        }).join('');
        var w = C.contrast(hex, C.INK_LIGHT), b = C.contrast(hex, C.INK_DARK);
        $('.app-cw', sheet).textContent = w.toFixed(1) + ' · ' + C.grade(w);
        $('.app-cb', sheet).textContent = b.toFixed(1) + ' · ' + C.grade(b);
    }
    // drives the generator's own colour input: "input" = live change (one
    // history entry until "change"), exactly what its colour picker does
    function setEditHex(hex, live, fromRange) {
        hex = hex.toUpperCase();
        var input = editInput();
        paintEdit(hex, fromRange);
        if (!input || input.value.toUpperCase() === hex) return;
        input.value = hex.toLowerCase();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        edit.pending = true;
        if (!live) commitEdit();
    }
    function commitEdit() {
        if (!edit.pending) return;
        edit.pending = false;
        var input = editInput();
        if (input) input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function toggleLockFromEdit() {
        commitEdit();
        var b = $('.sw[data-i="' + edit.i + '"] .sw__lock');
        if (b) b.click();
        paintLock();
    }
    function removeFromEdit() {
        commitEdit();
        var b = $('.sw[data-i="' + edit.i + '"] .sw__btn--remove');
        edit.mode = null;
        closeLayer(ui.edit);
        if (b && !b.disabled) b.click();
    }

    // ─── colour bands: tap to edit, hold to drag ─────────────────────────
    function wireStrip() {
        var strip = $('#strip');
        var press = null;
        var swallowClick = false;
        strip.addEventListener('pointerdown', function (e) {
            var sw = e.target.closest('.sw');
            if (!sw || e.target.closest('.sw__hex, .sw__lock, .sw__btn')) return;
            press = { sw: sw, x: e.clientX, y: e.clientY, id: e.pointerId };
            press.timer = setTimeout(function () {
                var handle = $('.sw__btn--drag', press.sw);
                if (!handle) return;
                swallowClick = true;
                if (native().reorder) native().reorder();
                // the generator's drag starts from its handle; hand it this pointer
                handle.dispatchEvent(new PointerEvent('pointerdown', {
                    bubbles: true, cancelable: true, pointerId: press.id, clientX: press.x, clientY: press.y, pointerType: e.pointerType, isPrimary: true,
                }));
                press = null;
            }, 380);
        });
        strip.addEventListener('pointermove', function (e) {
            if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) {
                clearTimeout(press.timer);
                press = null;
            }
        });
        var release = function () {
            if (press) clearTimeout(press.timer);
            press = null;
        };
        strip.addEventListener('pointerup', release);
        strip.addEventListener('pointercancel', release);
        strip.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        strip.addEventListener('click', function (e) {
            if (swallowClick) {
                swallowClick = false;
                e.stopPropagation();
                e.preventDefault();
                return;
            }
            if (e.target.closest('.sw__hex, .sw__lock')) return; // the generator copies / locks
            var sw = e.target.closest('.sw');
            if (!sw) return;
            e.stopPropagation();
            e.preventDefault();
            openEdit(+sw.dataset.i);
        }, true);
    }

    // ─── vision picker (the generator's own colour-blind preview tabs) ───
    var VISIONS = ['none', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'];
    function openVision() {
        openPicker(T('vision'), VISIONS.map(function (v) { return { value: v, label: T('v-' + v) }; }),
            $('#strip').dataset.vision || 'none',
            function (v) {
                var tab = $('#vision-tabs .tab[data-vision="' + v + '"]');
                if (tab) tab.click();
                paintChips();
            });
    }

    // ─── saved page: the generator's own saved list, moved ───────────────
    function buildSaved() {
        var head = IOS
            ? '<div class="app-page-top">' + btn('saved-back', 'back', 'back', 'app-round') + '</div>' +
              '<h1 class="app-large" data-a="saved"></h1><p class="app-sub app-saved-count"></p>'
            : '<div class="app-page-top">' + btn('saved-back', 'back', 'back', 'app-icon-btn') + '<h1 class="app-page-title" data-a="saved"></h1></div>' +
              '<p class="app-sub app-saved-count"></p>';
        var page = layer('page', head + '<div class="app-page-body"></div><p class="app-hint app-hint--page" data-a="hold-delete"></p>');
        ui.saved = page;
        $('.app-page-body', page).appendChild($('#saved'));
        // a click right after a hold (some WebViews send one) must not open the palette
        var swallowUntil = 0;
        page.addEventListener('click', function (e) {
            if (e.target.closest('[data-act="saved-back"]')) { closeLayer(page); return; }
            var li = e.target.closest('#saved-list li');
            if (e.target.closest('.row__del')) return; // the generator deletes it
            if (Date.now() < swallowUntil) { e.stopPropagation(); e.preventDefault(); return; }
            if (li && li.classList.contains('app-del')) { li.classList.remove('app-del'); e.stopPropagation(); return; }
            if (e.target.closest('#saved-list .row')) setTimeout(function () { closeLayer(page); }, 120);
        });
        // hold a row → show its delete button
        var hold = null;
        page.addEventListener('pointerdown', function (e) {
            var li = e.target.closest('#saved-list li');
            if (!li || e.target.closest('.row__del')) return;
            hold = { li: li, x: e.clientX, y: e.clientY };
            hold.timer = setTimeout(function () {
                $$('#saved-list li.app-del').forEach(function (o) { o.classList.remove('app-del'); });
                li.classList.add('app-del');
                if (native().lock) native().lock();
                hold.fired = true;
            }, 450);
        });
        var cancel = function (e) {
            if (!hold) return;
            if (hold.fired) {
                if (e.type !== 'pointermove') {
                    swallowUntil = Date.now() + 400;
                    hold = null;
                }
                return;
            }
            if (e.type === 'pointermove' && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 10) return;
            clearTimeout(hold.timer);
            hold = null;
        };
        ['pointermove', 'pointerup', 'pointercancel'].forEach(function (ev) { page.addEventListener(ev, cancel); });
        page.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    function openSaved() {
        paintSavedCount();
        openLayer(ui.saved);
    }
    function paintSavedCount() {
        var n = window.Palette.info().savedCount;
        var sub = $('.app-saved-count', ui.saved);
        sub.textContent = n === 1 ? A('saved-one') : A('saved-count', { n: n });
        // nothing saved: the generator's own "Nothing saved yet…" says it
        sub.hidden = !n;
        $('.app-hint--page', ui.saved).hidden = !n;
    }

    // ─── settings ────────────────────────────────────────────────────────
    var TILE = { vibrate: '#a86ce8', phone: '#e0b84c', copy: '#3f8ef0', sun: '#5c5c66', palette: '#ff9466', globe: '#3f8ef0', link: '#5c5c66', coffee: '#e5517b' };
    function row(ic, key, end, attrs) {
        var lead = IOS ? '<span class="app-tile" style="background:' + TILE[ic] + '">' + icon(ic, 17) + '</span>' : icon(ic, 22);
        return '<div class="app-row" ' + (attrs || '') + '>' + lead + '<span data-a="' + key + '"></span>' + end + '</div>';
    }
    function value(cls) { return '<span class="app-value"><span class="' + cls + '"></span>' + icon('chev', 16) + '</span>'; }
    function sw(key) { return '<button type="button" class="app-switch" role="switch" aria-checked="false" data-switch="' + key + '"><i></i></button>'; }
    function buildSettings() {
        var head = IOS
            ? '<div class="app-grabber"></div><div class="app-head"><span class="app-round app-round--sm app-spacer"></span><h2 class="app-head__title" data-a="settings"></h2>' +
              btn('settings-close', 'close', 'close', 'app-round app-round--sm') + '</div>'
            : '<div class="app-page-top">' + btn('settings-close', 'back', 'back', 'app-icon-btn') + '<h1 class="app-page-title" data-a="settings"></h1></div>';
        var html = head + '<div class="app-settings">' +
            '<h3 class="app-sec" data-a="generator"></h3><div class="app-list">' +
            row('vibrate', 'haptics', sw('haptics')) +
            row('phone', 'shake', sw('shake')) +
            row('copy', 'copy-as', value('app-v-format'), 'data-pick="format" role="button"') +
            '</div>' +
            '<h3 class="app-sec" data-a="look"></h3><div class="app-list">' +
            row('sun', 'appearance', value('app-v-appearance'), 'data-pick="appearance" role="button"') +
            '<div class="app-row app-row--accent">' + (IOS ? '<span class="app-tile app-tile--accent">' + icon('palette', 17) + '</span>' : icon('palette', 22)) +
            '<span data-a="accent"></span><span class="app-value"><span class="app-v-accent"></span></span>' +
            '<div class="app-swatches" role="radiogroup"></div></div>' +
            row('globe', 'language', value('app-v-language'), 'data-pick="language" role="button"') +
            '</div>' +
            '<h3 class="app-sec" data-a="about"></h3><div class="app-list">' +
            '<a class="app-row" href="https://palette.egenesio.com/">' + (IOS ? '<span class="app-tile" style="background:' + TILE.link + '">' + icon('link', 17) + '</span>' : icon('link', 22)) + '<span data-a="website"></span>' + value('') + '</a>' +
            '<a class="app-row" href="https://ko-fi.com/egenesio">' + (IOS ? '<span class="app-tile" style="background:' + TILE.coffee + '">' + icon('coffee', 17) + '</span>' : icon('coffee', 22)) + '<span data-a="kofi"></span>' + value('') + '</a>' +
            // in-app updates are Android only (iOS updates come from the App Store)
            (window.PaletteAppUpdates
                ? '<div class="app-row app-row--updates" role="button" tabindex="0">' + icon('refresh', 22) +
                  '<span class="app-row__text"><span data-a="updates"></span><small class="app-row__sub"></small></span>' +
                  '<span class="app-row__action" hidden></span></div>'
                : '') +
            '</div>' +
            (window.PaletteAppUpdates ? '<p class="app-note" data-a="updatesNote"></p>' : '') +
            '<p class="app-foot"><span class="app-version">Palette</span> · <span data-a="foot"></span></p></div>';
        var s = layer(IOS ? 'sheet' : 'page', html);
        s.classList.add('app-settings-layer');
        ui.settings = s;
        var swatches = $('.app-swatches', s);
        ACCENTS.forEach(function (a) {
            var b = el('<button type="button" class="app-swatch" role="radio" aria-checked="false"></button>');
            b.dataset.accent = a[0];
            b.style.setProperty('--sw', a[1]);
            b.style.setProperty('--sw-light', a[2]);
            swatches.appendChild(b);
        });
        s.addEventListener('click', function (e) {
            if (e.target.closest('[data-act="settings-close"]')) return closeLayer(s);
            var a = e.target.closest('.app-swatch');
            if (a) {
                store.setItem(ACCENT_KEY, a.dataset.accent);
                applyAccent();
                if (native().lock) native().lock();
                return paintSettings();
            }
            var t = e.target.closest('[data-switch]');
            if (t) return toggleSwitch(t.dataset.switch);
            var p = e.target.closest('[data-pick]');
            if (p) return pick(p.dataset.pick);
            // Updates row: install when there is an update, else check now
            if (e.target.closest('.app-row--updates')) {
                var k = Upd.status().kind;
                if (k === 'available' || k === 'needsPermission') Upd.install();
                else if (k !== 'checking' && k !== 'installing') Upd.check();
            }
        });
        if (Upd) Upd.onChange(paintUpdates);
        if (window.Capacitor && window.Capacitor.Plugins.App) {
            window.Capacitor.Plugins.App.getInfo().then(function (i) {
                $('.app-version', s).textContent = 'Palette ' + i.version;
            }).catch(function () {});
        }
    }
    function openSettings() {
        paintSettings();
        openLayer(ui.settings);
        // Settings shows the update status: check unless it is fresh or busy
        if (Upd && ['idle', 'error'].indexOf(Upd.status().kind) !== -1) Upd.check();
    }

    // ─── in-app updates (Android): native/updates.js does the work; the
    // Settings row shows its status, and a dot on ⋮ / Settings says one waits
    var Upd = window.PaletteAppUpdates;
    function paintUpdates() {
        if (!Upd || !ui.settings) return;
        var row = $('.app-row--updates', ui.settings);
        var s = Upd.status();
        var k = s.kind;
        $('.app-row__sub', row).textContent = k === 'upToDate' ? A('upToDate', { version: s.version })
            : k === 'available' ? A('updateAvailable', { version: s.update.version })
            : k === 'needsPermission' ? A('needsPermission')
            : k === 'installing' ? A('downloading', { percent: s.total ? Math.round((s.received / s.total) * 100) : 0 })
            : k === 'error' ? A('updateError', { message: s.message })
            : A('checking');
        var action = $('.app-row__action', row);
        var waiting = k === 'available' || k === 'needsPermission';
        action.textContent = waiting ? A('install') : k === 'upToDate' || k === 'error' ? A('checkNow') : '';
        action.classList.toggle('is-primary', waiting);
        action.hidden = !action.textContent;
        row.setAttribute('aria-busy', String(k === 'checking' || k === 'installing'));
        $$('[data-act="menu"], .app-menu [data-act="settings"], .app-top [data-act="settings"]').forEach(function (b) {
            b.classList.toggle('app-badge', waiting);
        });
    }
    var FORMATS = ['hex', 'rgb', 'hsl'];
    function currentFormat() {
        var on = $('#format-tabs .tab[aria-selected="true"]');
        return on ? on.dataset.format : 'hex';
    }
    function langs() {
        return $$('#lang-menu li').map(function (li) {
            var code = li.querySelector('span');
            return { value: li.dataset.lang, label: li.textContent.replace(code ? code.textContent : '', '').trim() };
        });
    }
    function paintSettings() {
        var s = ui.settings;
        $('[data-switch="haptics"]', s).setAttribute('aria-checked', String(!native().hapticsEnabled || native().hapticsEnabled()));
        $('[data-switch="shake"]', s).setAttribute('aria-checked', String(shakeOn()));
        $('.app-v-format', s).textContent = currentFormat().toUpperCase();
        $('.app-v-appearance', s).textContent = A(appearance());
        var acc = accent();
        $('.app-v-accent', s).textContent = A(acc);
        $$('.app-swatch', s).forEach(function (b) {
            b.setAttribute('aria-checked', String(b.dataset.accent === acc));
            b.setAttribute('aria-label', A(b.dataset.accent));
        });
        var l = root.getAttribute('lang');
        var cur = langs().filter(function (x) { return x.value === l; })[0];
        $('.app-v-language', s).textContent = cur ? cur.label : l;
    }
    function toggleSwitch(key) {
        if (key === 'haptics') {
            var on = !native().hapticsEnabled();
            native().setHapticsEnabled(on);
            if (on) tap();
        } else if (key === 'shake') {
            setShake(!shakeOn());
        }
        paintSettings();
    }
    function pick(what) {
        if (what === 'format') {
            openPicker(A('copy-as'), FORMATS.map(function (f) { return { value: f, label: f.toUpperCase() }; }), currentFormat(), function (v) {
                var tab = $('#format-tabs .tab[data-format="' + v + '"]');
                if (tab) tab.click();
                paintSettings();
            });
        } else if (what === 'appearance') {
            openPicker(A('appearance'), ['system', 'light', 'dark'].map(function (v) { return { value: v, label: A(v) }; }), appearance(), function (v) {
                if (v === 'system') {
                    if (store.removeItem) store.removeItem('theme');
                    else store.setItem('theme', '');
                } else store.setItem('theme', v);
                applyAppearance();
                paintSettings();
            });
        } else if (what === 'language') {
            openPicker(A('language'), langs(), root.getAttribute('lang'), function (v) {
                var li = $('#lang-menu li[data-lang="' + v + '"]');
                if (li) li.click();
            });
        }
    }

    // ─── shake to generate ───────────────────────────────────────────────
    var SHAKE_KEY = 'native:shake';
    var lastShake = 0;
    function shakeOn() { return store.getItem(SHAKE_KEY) === '1'; }
    function onMotion(e) {
        var a = e.acceleration;
        if (!a || a.x == null) return;
        var force = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
        var now = Date.now();
        if (force < 15 || now - lastShake < 1200 || stack.length || $$('dialog').some(function (d) { return d.open; })) return;
        lastShake = now;
        window.Palette.generate();
    }
    function listenShake() {
        window.removeEventListener('devicemotion', onMotion);
        if (shakeOn()) window.addEventListener('devicemotion', onMotion);
    }
    function setShake(on) {
        var DM = window.DeviceMotionEvent;
        if (on && DM && typeof DM.requestPermission === 'function') {
            // iOS asks once, from this tap
            DM.requestPermission().then(function (r) {
                store.setItem(SHAKE_KEY, r === 'granted' ? '1' : '0');
                listenShake();
                paintSettings();
            }).catch(function () {});
            return;
        }
        store.setItem(SHAKE_KEY, on ? '1' : '0');
        listenShake();
    }

    // ─── state from the generator → bars and chips ───────────────────────
    function paintChips() {
        var base = ($('#base-hex') || {}).value || '';
        var chip = $('.app-chip--base');
        if (chip) {
            $('.app-dot', chip).style.background = base;
            $('.app-base-hex', chip).textContent = base.toUpperCase();
        }
        var v = $('#strip').dataset.vision || 'none';
        var vb = $('[data-act="vision"]');
        if (vb) {
            vb.classList.toggle('on', v !== 'none');
            vb.setAttribute('aria-label', T('vision') + ': ' + T('v-' + v));
        }
    }
    function onState(info) {
        $$('[data-act="undo"]').forEach(function (b) { b.disabled = !info.canUndo; });
        $$('[data-act="redo"]').forEach(function (b) { b.disabled = !info.canRedo; });
        $$('.app-save').forEach(function (b) {
            b.classList.toggle('on', info.isSaved);
            b.setAttribute('aria-pressed', String(info.isSaved));
            b.innerHTML = icon('heart', IOS ? 22 : 24, info.isSaved);
        });
        paintChips();
        if (ui.saved && !ui.saved.hidden) paintSavedCount();
        var file = $('.app-file');
        if (file) file.textContent = 'palette-' + info.colors[0].slice(1).toLowerCase() + '….' + ({ css: 'css', scss: 'scss', tailwind: 'js', json: 'json', array: 'txt', svg: 'svg' }[($('#export-tabs .tab[aria-selected="true"]') || { dataset: {} }).dataset.export] || 'css');
    }

    // ─── texts (app strings via data-a, generator strings via data-t) ────
    function paintTexts() {
        $$('[data-a]').forEach(function (n) { n.textContent = A(n.dataset.a); });
        $$('[data-t]').forEach(function (n) { n.textContent = T(n.dataset.t); });
        $$('[data-a-label]').forEach(function (n) {
            var k = n.dataset.aLabel;
            var s = { undo: T('undo'), redo: T('redo'), save: T('save'), share: T('share'), export: T('export'), lock: T('lock'), remove: T('remove'), close: T('close'), photo: T('image-title') }[k];
            n.setAttribute('aria-label', s || A(k));
        });
        if (ui.settings && !ui.settings.hidden) paintSettings();
        if (ui.saved) paintSavedCount();
        paintUpdates();
    }

    // ─── Ko-fi pop-up: now and then right after saving a palette ─────────
    // Same rules as color-game-mobile (where it follows a game): from the 3rd
    // save, at least 5 saves since it last showed, then a 1 in 4 chance;
    // "Don't show this again" turns it off for good.
    var KOFI_SAVES = 'native:saves'; // palettes saved, ever
    var KOFI_LAST = 'native:kofiLast'; // saves when it last showed
    var KOFI_NEVER = 'native:kofiNever';
    var kofiTimer = null;
    function buildKofi() {
        var k = layer('kofi',
            '<span class="app-kofi__icon">' + icon('heart', 26, true) + '</span>' +
            '<h2 data-a="kofiTitle"></h2><p data-a="kofiText"></p>' +
            '<label class="app-kofi__never"><input type="checkbox"><span data-a="neverAgain"></span></label>' +
            '<div class="app-kofi__actions">' +
            '<button type="button" class="app-quiet app-kofi__later" data-a="notNow"></button>' +
            '<a class="app-primary app-kofi__go" href="https://ko-fi.com/egenesio" data-a="support"></a></div>');
        k.classList.add('app-kofi');
        ui.kofi = k;
        // closing it any way (Not now, scrim, back) keeps the checkbox choice
        k.onclose = function () {
            if ($('.app-kofi__never input', k).checked) store.setItem(KOFI_NEVER, '1');
        };
        $('.app-kofi__later', k).addEventListener('click', function () { closeLayer(k); });
        // the link opens Ko-fi in the browser; close the pop-up behind it
        $('.app-kofi__go', k).addEventListener('click', function () { setTimeout(function () { closeLayer(k); }, 300); });
    }
    function onSaved(e) {
        if (!e.detail || !e.detail.isSaved) return;
        var saves = (parseInt(store.getItem(KOFI_SAVES), 10) || 0) + 1;
        store.setItem(KOFI_SAVES, String(saves));
        if (store.getItem(KOFI_NEVER) === '1' || saves < 3) return;
        var last = parseInt(store.getItem(KOFI_LAST), 10) || 0;
        if (last && saves - last < 5) return;
        if (Math.random() >= 0.25) return;
        clearTimeout(kofiTimer);
        // a moment later, so the "saved" toast lands first
        kofiTimer = setTimeout(function () {
            kofiTimer = null;
            var dialogOpen = Array.prototype.some.call(document.querySelectorAll('dialog'), function (d) { return d.open; });
            if (stack.length || dialogOpen) return;
            store.setItem(KOFI_LAST, String(saves));
            $('.app-kofi__never input', ui.kofi).checked = false;
            openLayer(ui.kofi);
        }, 1200);
    }

    // ─── back button (called by native/bridge.js) ────────────────────────
    window.PaletteUI = {
        back: function () {
            if (!stack.length) return false;
            closeLayer(stack[stack.length - 1]);
            return true;
        },
    };

    // ─── start once the generator has rendered ───────────────────────────
    function ready() {
        return new Promise(function (resolve) {
            (function check() {
                var strip = document.getElementById('strip');
                if (window.Palette && strip && strip.children.length) resolve();
                else setTimeout(check, 20);
            })();
        });
    }
    Promise.all([ready(), modules]).then(function () {
        build();
        wireStrip();
        listenShake();
        paintTexts();
        onState(window.Palette.info());
        document.addEventListener('palette:state', function (e) { onState(e.detail); });
        document.addEventListener('palette:saved', onSaved);
        document.addEventListener('langchange', function () { setTimeout(paintTexts, 0); });
        document.body.classList.add('app-ready');
    });
})();
