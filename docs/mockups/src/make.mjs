// Phase 5 mockups: writes one HTML artboard per screen (390 × 844) for iOS and
// Android, renders each to PNG with headless Chrome, and builds an overview
// strip per platform. Design source for docs/mockups/{ios,android}/*.png;
// change this file and run it again rather than editing the PNGs.
//
//   node docs/mockups/src/make.mjs          (CHROME=… to point at another build)
//
// Fonts: Syne and DM Mono from web/fonts; Adwaita Sans stands in for SF Pro
// (iOS) and Noto Sans for Roboto (Android) on this Linux box.
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir, tmpdir } from 'node:os';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../..');
const outDir = join(root, 'docs/mockups');
const build = join(tmpdir(), 'palette-mockups');
const CHROME =
  process.env.CHROME ||
  join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const W = 390;
const H = 844;

// ─── sample palette ──────────────────────────────────────────────────────
const PALETTE = [
  { hex: '#E9C46A', name: 'Saffron' },
  { hex: '#F4A261', name: 'Sandy Brown' },
  { hex: '#E76F51', name: 'Burnt Sienna', locked: true },
  { hex: '#2A9D8F', name: 'Persian Green' },
  { hex: '#264653', name: 'Charcoal' },
];
const SAVED = [
  { colors: ['#E9C46A', '#F4A261', '#E76F51', '#2A9D8F', '#264653'], when: 'Today' },
  { colors: ['#FC598E', '#FE4654', '#FF5733', '#FF8021', '#FFB10F'], when: 'Yesterday' },
  { colors: ['#6899E5', '#576BE4', '#5746E3', '#7335E2', '#9723E2'], when: '24 Nov' },
  { colors: ['#0B132B', '#1C2541', '#3A506B', '#5BC0BE', '#E0FBFC', '#F2F2F2'], when: '22 Nov' },
  { colors: ['#F2E8CF', '#A7C957', '#6A994E', '#386641'], when: '20 Nov' },
];

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const ink = (hex) => (ratio(hex, '#111111') >= ratio(hex, '#FFFFFF') ? '#111111' : '#FFFFFF');
const grade = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA Large' : 'Fail');

// ─── icons (24-unit strokes) ─────────────────────────────────────────────
const P = {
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
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  back: 'M19 12H5M12 19l-7-7 7-7',
  check: 'M20 6 9 17l-5-5',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5 5 3.5 3.5M20.5 20.5 19 19M5 19l-1.5 1.5M20.5 3.5 19 5M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  vibrate: 'M8 4h8v16H8zM4 8v8M20 8v8',
  phone: 'M7 2h10v20H7zM11 18h2',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  type: 'M4 7V4h16v3M9 20h6M12 4v16',
  coffee: 'M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 2v3M10 2v3M14 2v3',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  image: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM21 15l-5-5L5 21',
  dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M15.5 8.5h.01M8.5 15.5h.01M12 12h.01',
};
const icon = (name, size = 22, cls = '') =>
  `<svg class="i ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${P[name]}"/></svg>`;

// ─── shared pieces ───────────────────────────────────────────────────────
function statusBar(p) {
  const bars = `<span class="sb-icons"><i class="sig"></i><i class="wifi"></i><i class="bat"></i></span>`;
  return p === 'ios'
    ? `<div class="status ios-status"><span>9:41</span><span class="island"></span>${bars}</div>`
    : `<div class="status and-status"><span>9:41</span><span class="punch"></span>${bars}</div>`;
}
const homeBar = (p) => (p === 'ios' ? '<div class="home-ind"></div>' : '<div class="gesture"></div>');

function swatchStack({ compact = false } = {}) {
  return `<div class="stack${compact ? ' stack--compact' : ''}">${PALETTE.map((c) => {
    const k = ink(c.hex);
    const r = ratio(c.hex, k);
    return `<div class="band${c.locked ? ' band--locked' : ''}" style="background:${c.hex};color:${k}">
      <div class="band__txt"><b class="hex">${c.hex}</b><span class="name">${c.name}</span></div>
      <span class="badge">${grade(r)} ${r.toFixed(1)}</span>
      <span class="band__lock">${icon(c.locked ? 'lock' : 'unlock', 20)}</span>
    </div>`;
  }).join('')}</div>`;
}

function controls(p) {
  const base = PALETTE[2].hex;
  return `<div class="controls ${p}">
    <span class="chip chip--base"><i class="dot" style="background:${base}"></i>${base}</span>
    <span class="chip">Analogous ${icon('down', 16)}</span>
    <span class="chip chip--step">${icon('minus', 16)}<b>5</b>${icon('plus', 16)}</span>
    <span class="chip chip--icon">${icon('camera', 18)}</span>
    <span class="chip chip--icon">${icon('eye', 18)}</span>
  </div>`;
}

// ─── screens ─────────────────────────────────────────────────────────────
const screens = {
  '1-generate': (p) =>
    p === 'ios'
      ? `${statusBar(p)}
        <div class="ios-top">
          <span class="glass cap">${icon('undo')}<i class="sep"></i>${icon('redo')}</span>
          <span class="ios-title">Palette</span>
          <span class="glass cap">${icon('stack')}<i class="sep"></i>${icon('gear')}</span>
        </div>
        ${controls(p)}
        ${swatchStack()}
        <div class="ios-bottom">
          <span class="glass round on">${icon('heart', 22, 'fill')}</span>
          <span class="btn-primary">${icon('shuffle', 20)} Generate</span>
          <span class="glass round">${icon('share')}</span>
        </div>
        <p class="hint">Tap a hex to copy · tap a colour to edit · hold to drag</p>
        ${homeBar(p)}`
      : `${statusBar(p)}
        <div class="m3-top">
          <span class="m3-title">Palette</span>
          <span class="m3-actions">${icon('undo')}${icon('redo')}${icon('stack')}${icon('more')}</span>
        </div>
        ${controls(p)}
        ${swatchStack()}
        <div class="m3-bottombar">
          <span class="m3-act on">${icon('heart', 24, 'fill')}</span>
          <span class="m3-act">${icon('code', 24)}</span>
          <span class="m3-act">${icon('share', 24)}</span>
          <span class="fab">${icon('shuffle', 22)} Generate</span>
        </div>
        ${homeBar(p)}`,

  '2-edit': (p) => {
    const c = PALETTE[2];
    const shades = ['#FDF0EC', '#FADCD4', '#F5B8A8', '#EF937D', '#EB8166', '#E76F51', '#D24E2D', '#A93D23', '#7F2E1A', '#561F12', '#2E110A'];
    const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
    const slider = (label, value, grad, pos) => `<div class="slider">
        <div class="slider__head"><span>${label}</span><b>${value}</b></div>
        <div class="track" style="background:${grad}"><i class="knob" style="left:${pos}%"></i></div></div>`;
    const body = `
        <div class="edit-preview" style="background:${c.hex};color:${ink(c.hex)}">
          <b class="hex">${c.hex}</b><span class="name">${c.name}</span>
        </div>
        <div class="field">${icon('type', 18)}<span>E76F51</span><span class="field__end">HEX</span></div>
        ${slider('Hue', '12°', 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)', 3.3)}
        ${slider('Saturation', '76%', 'linear-gradient(90deg,#8a7f7c,#ff4d1f)', 76)}
        ${slider('Lightness', '61%', 'linear-gradient(90deg,#000,#e76f51,#fff)', 61)}
        <div class="sec">Shades</div>
        <div class="shades">${shades.map((s, i) => `<i class="${i === 5 ? 'cur' : ''}" style="background:${s}"><small style="color:${ink(s)}">${steps[i]}</small></i>`).join('')}</div>
        <div class="contrast"><span><i style="background:#fff"></i>on white <b>3.1 · AA Large</b></span><span><i style="background:#111"></i>on black <b>6.6 · AA</b></span></div>`;
    return p === 'ios'
      ? `${statusBar(p)}<div class="dim-under">${swatchStack({ compact: true })}</div>
        <div class="sheet ios-sheet tall"><div class="grabber"></div>
          <div class="sheet-head"><span class="glass round sm">${icon('lock', 18)}</span><span class="sheet-title">Edit colour</span><span class="glass round sm">${icon('close', 18)}</span></div>
          ${body}
          <div class="sheet-actions"><span class="btn-quiet danger">${icon('trash', 18)} Remove</span><span class="btn-primary wide">Done</span></div>
        </div>${homeBar(p)}`
      : `${statusBar(p)}<div class="dim-under">${swatchStack({ compact: true })}</div>
        <div class="sheet m3-sheet tall"><div class="handle"></div>
          <div class="sheet-head m3"><span class="sheet-title">Edit colour</span><span class="m3-icon-btn">${icon('lock', 20)}</span><span class="m3-icon-btn">${icon('trash', 20)}</span></div>
          ${body}
          <div class="sheet-actions"><span class="btn-text">Cancel</span><span class="btn-primary wide">Done</span></div>
        </div>${homeBar(p)}`;
  },

  '3-export': (p) => {
    const tabs = ['CSS', 'SCSS', 'Tailwind', 'JSON', 'Array', 'SVG'];
    const code = `:root {
  --palette-1: #E9C46A; /* Saffron */
  --palette-2: #F4A261; /* Sandy Brown */
  --palette-3: #E76F51; /* Burnt Sienna */
  --palette-4: #2A9D8F; /* Persian Green */
  --palette-5: #264653; /* Charcoal */
}`;
    const body = `
        <div class="strip">${PALETTE.map((c) => `<i style="background:${c.hex}"></i>`).join('')}</div>
        <div class="seg ${p}">${tabs.map((t, i) => `<span class="${i === 0 ? 'on' : ''}">${t}</span>`).join('')}</div>
        <pre class="code">${code}</pre>
        <div class="list ${p}">
          <div class="row">${icon('copy', 20, 'ico')}<span>Copy code</span></div>
          <div class="row">${icon('share', 20, 'ico')}<span>Save or send file</span><small>palette-e9c46a….css</small></div>
          <div class="row">${icon('image', 20, 'ico')}<span>Save image (PNG)</span><small>1600 × 900</small></div>
          <div class="row">${icon('link', 20, 'ico')}<span>Share link</span><small>palette.egenesio.com</small></div>
        </div>`;
    return p === 'ios'
      ? `${statusBar(p)}<div class="dim-under">${swatchStack({ compact: true })}</div>
        <div class="sheet ios-sheet tall"><div class="grabber"></div>
          <div class="sheet-head"><span class="spacer"></span><span class="sheet-title">Export</span><span class="glass round sm">${icon('close', 18)}</span></div>
          ${body}</div>${homeBar(p)}`
      : `${statusBar(p)}<div class="dim-under">${swatchStack({ compact: true })}</div>
        <div class="sheet m3-sheet tall"><div class="handle"></div>
          <div class="sheet-head m3"><span class="sheet-title">Export</span></div>
          ${body}</div>${homeBar(p)}`;
  },

  '4-saved': (p) => {
    const rows = SAVED.map(
      (s, i) => `<div class="saved-row${i === 0 ? ' cur' : ''}">
        <div class="saved-strip">${s.colors.map((h) => `<i style="background:${h}"></i>`).join('')}</div>
        <div class="saved-meta"><span>${s.colors.length} colours</span><small>${s.when}</small></div>
        ${i === 0 ? `<span class="pill">${icon('check', 14)} Current</span>` : icon('chev', 18, 'chev')}
      </div>`,
    ).join('');
    return p === 'ios'
      ? `${statusBar(p)}
        <div class="ios-top"><span class="glass round">${icon('back')}</span><span></span><span class="glass round">${icon('more')}</span></div>
        <h1 class="ios-large">Saved</h1><p class="ios-sub">5 palettes on this iPhone</p>
        <div class="saved-list">${rows}</div>
        <p class="hint">Swipe left on a palette to delete it</p>${homeBar(p)}`
      : `${statusBar(p)}
        <div class="m3-top"><span class="m3-nav">${icon('back')}</span><span class="m3-title">Saved</span><span class="m3-actions">${icon('more')}</span></div>
        <p class="m3-sub">5 palettes on this phone</p>
        <div class="saved-list">${rows}</div>
        <p class="hint">Long-press a palette to delete it</p>${homeBar(p)}`;
  },

  '5-settings': (p) => {
    const accents = [['#FF9466', '#C2410C'], ['#6BB6A3'], ['#D4EE5E'], ['#BB86FC'], ['#E0B84C'], ['#8BC48A'], ['#E58FB4'], ['#F0785A'], ['#8FA8FF'], ['#F0EEE8']];
    const sw = `<div class="swatches">${accents.map((a, i) => `<i class="${i === 0 ? 'on' : ''}" style="background:${a[0]}"></i>`).join('')}</div>`;
    const toggle = (on) => `<span class="switch ${p}${on ? ' on' : ''}"><i></i></span>`;
    const row = (ic, color, label, end) =>
      `<div class="row">${p === 'ios' ? `<span class="tile" style="background:${color}">${icon(ic, 17)}</span>` : icon(ic, 22, 'ico')}<span>${label}</span>${end}</div>`;
    const val = (v) => `<span class="val">${v}${icon('chev', 16, 'chev')}</span>`;
    const lists = `
        <div class="sec">Generator</div>
        <div class="list ${p}">
          ${row('vibrate', '#A86CE8', 'Haptics', toggle(true))}
          ${row('phone', '#E0B84C', 'Shake to generate', toggle(false))}
          ${row('copy', '#3F8EF0', 'Copy colours as', val('HEX'))}
        </div>
        <div class="sec">Look</div>
        <div class="list ${p}">
          ${row('sun', '#2C2C2E', 'Appearance', val('System'))}
          <div class="row col">${p === 'ios' ? `<span class="tile" style="background:#FF9466">${icon('heart', 17)}</span>` : icon('heart', 22, 'ico')}<span>Accent</span><span class="val">Mandarin</span>${sw}</div>
          ${row('globe', '#3F8EF0', 'Language', val('English'))}
        </div>
        <div class="sec">About</div>
        <div class="list ${p}">
          ${row('link', '#5C5C66', 'Palette on the web', val(''))}
          ${row('coffee', '#E5517B', 'Support on Ko-fi', val(''))}
        </div>
        <p class="foot">Palette 1.0 · Everything stays on this device.</p>`;
    return p === 'ios'
      ? `${statusBar(p)}<div class="dim-under">${swatchStack({ compact: true })}</div>
        <div class="sheet ios-sheet full"><div class="grabber"></div>
          <div class="sheet-head"><span class="spacer"></span><span class="sheet-title">Settings</span><span class="glass round sm">${icon('close', 18)}</span></div>
          ${lists}</div>${homeBar(p)}`
      : `${statusBar(p)}
        <div class="m3-top"><span class="m3-nav">${icon('back')}</span><span class="m3-title">Settings</span><span></span></div>
        <div class="m3-page">${lists}</div>${homeBar(p)}`;
  },
};

// ─── CSS ─────────────────────────────────────────────────────────────────
const fontDir = relative(build, join(root, 'web/fonts'));
const CSS = `
@font-face{font-family:Syne;src:url(${fontDir}/syne-latin-700-normal.woff2);font-weight:700}
@font-face{font-family:"DM Mono";src:url(${fontDir}/dm-mono-latin-400-normal.woff2);font-weight:400}
:root{--bg:#1b1b1b;--surface:#262626;--surface-2:#2e2e30;--line:rgba(255,255,255,.08);--text:#efefef;--mid:#9a9aa2;--dim:#6a6a72;
  --accent:#ff9466;--accent-ink:#1b1b1b;--accent-lo:rgba(255,148,102,.14);
  --glass:rgba(255,255,255,.1);--glass-line:rgba(255,255,255,.16);--glass-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 8px 24px rgba(0,0,0,.35);
  --tonal:color-mix(in srgb,var(--accent) 20%,var(--surface));--on-tonal:color-mix(in srgb,var(--accent) 45%,#fff);--scrim:rgba(0,0,0,.55)}
.light{--bg:#f0eee8;--surface:#fff;--surface-2:#e6e3dc;--line:rgba(0,0,0,.08);--text:#17171a;--mid:#5e5e66;--dim:#8a8a94;
  --accent:#c2410c;--accent-ink:#fff;--accent-lo:rgba(194,65,12,.08);
  --glass:rgba(255,255,255,.62);--glass-line:rgba(20,24,42,.08);--glass-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 8px 24px rgba(20,24,42,.1);
  --tonal:color-mix(in srgb,var(--accent) 14%,#fff);--on-tonal:color-mix(in srgb,var(--accent) 70%,#000);--scrim:rgba(0,0,0,.3)}
*{box-sizing:border-box;margin:0}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:var(--bg);color:var(--text);font:15px/1.35 "Adwaita Sans",system-ui,sans-serif;position:relative;-webkit-font-smoothing:antialiased}
body.android{font-family:"Noto Sans",Roboto,sans-serif}
.i{flex:none;display:block}.i.fill path{fill:currentColor}
.hex{font-family:Syne;font-weight:700;letter-spacing:.01em}
/* status bars */
.status{height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 30px 0 42px;font-weight:600;font-size:16px}
.and-status{height:40px;padding:0 22px;font-size:14px;font-weight:500}
.island{width:122px;height:36px;border-radius:20px;background:#000;position:absolute;left:134px;top:11px}
.punch{width:12px;height:12px;border-radius:50%;background:#000;position:absolute;left:189px;top:14px}
.light .island,.light .punch{background:#000}
.sb-icons{display:flex;gap:6px;align-items:center}.sb-icons i{display:block;background:currentColor;border-radius:2px}
.sig{width:17px;height:11px;clip-path:polygon(0 100%,100% 0,100% 100%)}.wifi{width:15px;height:11px;border-radius:15px 15px 2px 2px!important;clip-path:polygon(50% 100%,0 0,100% 0)}
.bat{width:25px;height:12px;border-radius:3px!important}
.home-ind{position:absolute;bottom:8px;left:50%;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:var(--text)}
.gesture{position:absolute;bottom:8px;left:50%;width:108px;height:4px;margin-left:-54px;border-radius:2px;background:var(--text);opacity:.8}
/* iOS top */
.ios-top{display:flex;align-items:center;justify-content:space-between;padding:4px 16px 10px}
.glass{background:var(--glass);border:1px solid var(--glass-line);box-shadow:var(--glass-shadow);backdrop-filter:blur(24px);display:inline-flex;align-items:center;justify-content:center;color:var(--text)}
.cap{height:44px;border-radius:22px;padding:0 12px;gap:12px}.cap .sep{width:1px;height:20px;background:var(--glass-line)}
.round{width:44px;height:44px;border-radius:50%}.round.sm{width:34px;height:34px}
.round.on{color:var(--accent)}
.ios-title{font-family:Syne;font-weight:700;font-size:21px}
.ios-large{font-family:Syne;font-size:34px;padding:6px 20px 0}.ios-sub{color:var(--mid);padding:2px 20px 14px;font-size:14px}
/* Android top */
.m3-top{height:64px;display:flex;align-items:center;padding:0 8px 0 16px;gap:8px}.m3-top .m3-title{flex:1}
.m3-title{font-family:Syne;font-weight:700;font-size:22px}
.m3-nav{width:40px;height:40px;display:grid;place-items:center;margin-left:-6px}
.m3-actions{display:flex;gap:4px}.m3-actions .i{margin:9px}
.m3-sub{color:var(--mid);padding:0 20px 12px;font-size:14px}
/* controls */
.controls{display:flex;gap:8px;padding:0 16px 12px;overflow:hidden}
.chip{height:36px;border-radius:18px;background:var(--surface);display:inline-flex;align-items:center;gap:6px;padding:0 12px;font-size:14px;font-weight:600;white-space:nowrap;flex:none}
.controls.android .chip{border-radius:10px;background:transparent;border:1px solid #6f6f78}
.light .controls.android .chip{border-color:#b8b6b0}
.chip--base{font-family:"DM Mono";font-weight:400;padding-left:6px}.dot{width:24px;height:24px;border-radius:50%;display:block}
.controls.android .dot{border-radius:6px}
.chip--step{gap:10px}.chip--step b{font-family:Syne;font-size:15px;min-width:10px;text-align:center}
.chip--icon{width:36px;padding:0;justify-content:center}
/* swatch stack */
.stack{margin:0 16px;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;height:548px}
.android .stack{border-radius:24px}
.band{flex:1;display:flex;align-items:center;gap:10px;padding:0 18px;position:relative}
.band__txt{flex:1;display:flex;flex-direction:column}
.band .hex{font-size:26px;line-height:1.05}.band .name{font-size:13px;opacity:.75;margin-top:2px}
.badge{font-family:"DM Mono";font-size:11px;border:1px solid currentColor;border-radius:10px;padding:2px 7px;opacity:.85}
.band__lock{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;opacity:.6}
.band--locked .band__lock{opacity:1;background:rgba(0,0,0,.16)}
.stack--compact{height:600px}
/* iOS bottom */
.ios-bottom{position:absolute;left:16px;right:16px;bottom:58px;display:flex;align-items:center;gap:10px}
.btn-primary{flex:1;height:50px;border-radius:25px;background:var(--accent);color:var(--accent-ink);display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:700;font-size:17px}
.android .btn-primary{height:48px;border-radius:24px;font-size:15px;font-weight:600}
.btn-primary.wide{flex:1}
.hint{position:absolute;left:0;right:0;bottom:24px;text-align:center;color:var(--dim);font-size:12px}
/* Android bottom app bar */
.m3-bottombar{position:absolute;left:0;right:0;bottom:0;height:104px;padding:0 16px 24px 8px;background:var(--surface);display:flex;align-items:center;gap:4px}
.m3-act{width:48px;height:48px;display:grid;place-items:center;color:var(--text)}.m3-act.on{color:var(--accent)}
.fab{margin-left:auto;height:56px;border-radius:16px;padding:0 20px;background:var(--tonal);color:var(--on-tonal);display:inline-flex;align-items:center;gap:10px;font-weight:600;font-size:15px;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.android .hint{display:none}
/* sheets */
.dim-under{position:absolute;inset:54px 0 0;opacity:.35}
.dim-under::after{content:"";position:absolute;inset:-60px 0 0;background:var(--scrim)}
.sheet{position:absolute;left:0;right:0;bottom:0;background:var(--bg);padding:8px 16px 40px}
.ios-sheet{border-radius:24px 24px 0 0}.m3-sheet{border-radius:28px 28px 0 0;background:var(--surface)}
.light .m3-sheet{background:#f7f5f0}
.sheet.tall{top:96px}.sheet.full{top:62px}
.grabber,.handle{width:36px;height:5px;border-radius:3px;background:var(--dim);margin:0 auto 10px;opacity:.6}.handle{width:32px;height:4px;margin-bottom:14px}
.sheet-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}.spacer{width:34px}
.sheet-title{font-weight:700;font-size:17px}
.sheet-head.m3{justify-content:flex-start;gap:4px}.sheet-head.m3 .sheet-title{font-family:Syne;font-size:22px;flex:1}
.m3-icon-btn{width:40px;height:40px;display:grid;place-items:center}
.sheet-actions{position:absolute;left:16px;right:16px;bottom:34px;display:flex;gap:12px;align-items:center}
.btn-quiet{height:50px;padding:0 16px;border-radius:25px;background:var(--surface);display:inline-flex;align-items:center;gap:6px;font-weight:600}
.danger{color:#ff6b6b}.light .danger{color:#c62828}
.btn-text{padding:0 18px;color:var(--accent);font-weight:600}
/* edit */
.edit-preview{height:96px;border-radius:18px;padding:16px 18px;display:flex;flex-direction:column;justify-content:flex-end}
.edit-preview .hex{font-size:30px}.edit-preview .name{font-size:13px;opacity:.75}
.field{margin:12px 0 6px;height:46px;border-radius:12px;background:var(--surface);display:flex;align-items:center;gap:10px;padding:0 14px;font-family:"DM Mono";font-size:16px}
.m3-sheet .field{background:transparent;border:1px solid #6f6f78}.light .m3-sheet .field{border-color:#b8b6b0}
.field__end{margin-left:auto;color:var(--mid);font-size:12px}.field .i{color:var(--mid)}
.slider{margin-top:12px}.slider__head{display:flex;justify-content:space-between;font-size:13px;color:var(--mid);margin-bottom:8px}.slider__head b{color:var(--text);font-family:"DM Mono";font-weight:400}
.track{height:28px;border-radius:14px;position:relative}
.knob{position:absolute;top:-3px;width:34px;height:34px;margin-left:-17px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35);border:3px solid #fff}
.m3-sheet .track{height:16px;border-radius:8px;margin:6px 0}.m3-sheet .knob{top:-12px;width:6px;height:40px;margin-left:-3px;border-radius:3px;border:0}
.sec{font-size:13px;font-weight:600;color:var(--mid);margin:18px 4px 8px}
.shades{display:grid;grid-template-columns:repeat(11,1fr);gap:4px}.shades i{height:44px;border-radius:8px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:3px}
.shades small{font-family:"DM Mono";font-size:8px;opacity:.8}.shades i.cur{outline:2px solid var(--text);outline-offset:2px}
.contrast{display:flex;justify-content:space-between;margin-top:14px;font-size:12px;color:var(--mid)}.contrast span{display:flex;align-items:center;gap:6px}
.contrast i{width:14px;height:14px;border-radius:4px;border:1px solid var(--line)}.contrast b{color:var(--text);font-weight:600}
/* export */
.strip{height:44px;border-radius:12px;overflow:hidden;display:flex}.strip i{flex:1}
.seg{display:flex;gap:6px;margin:14px 0 12px;overflow:hidden}
.seg span{padding:8px 13px;border-radius:17px;background:var(--surface);font-size:13px;font-weight:600;white-space:nowrap}
.seg span.on{background:var(--accent);color:var(--accent-ink)}
.seg.android{gap:0;border:1px solid #6f6f78;border-radius:18px;overflow:hidden}.light .seg.android{border-color:#b8b6b0}
.seg.android span{border-radius:0;background:transparent;border-right:1px solid #6f6f78;flex:1;text-align:center;padding:8px 0}.seg.android span:last-child{border:0}
.seg.android span.on{background:var(--tonal);color:var(--on-tonal)}
.code{background:var(--surface);border-radius:14px;padding:14px;font:12px/1.65 "DM Mono";color:var(--text);white-space:pre;overflow:hidden}
.m3-sheet .code{background:var(--bg)}
/* lists */
.list{margin-top:14px;border-radius:14px;background:var(--surface);overflow:hidden}
.list.android{border-radius:20px}.m3-sheet .list.android{background:var(--bg)}
.row{min-height:50px;display:flex;align-items:center;gap:12px;padding:0 14px;border-bottom:1px solid var(--line);font-size:16px;position:relative}
.list.android .row{min-height:56px;padding:0 18px;gap:18px}
.row:last-child{border:0}.row small{margin-left:auto;color:var(--mid);font-size:12px}.row .ico{color:var(--accent)}
.list.android .row .ico{color:var(--mid)}
.row.col{flex-wrap:wrap;padding-top:12px;padding-bottom:14px}
.tile{width:29px;height:29px;border-radius:8px;display:grid;place-items:center;color:#fff}
.val{margin-left:auto;display:flex;align-items:center;gap:4px;color:var(--mid);font-size:15px}.chev{color:var(--dim)}
.switch{margin-left:auto;width:51px;height:31px;border-radius:16px;background:#3a3a3e;position:relative}.switch i{position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff}
.switch.on{background:var(--accent)}.switch.on i{left:22px}.light .switch{background:#dcdad4}.light .switch.on{background:var(--accent)}
.switch.android{width:52px;height:32px;background:transparent;border:2px solid #8b9089}.switch.android i{width:16px;height:16px;top:6px;left:6px;background:#8b9089}
.switch.android.on{background:var(--accent);border-color:var(--accent)}.switch.android.on i{width:24px;height:24px;top:2px;left:22px;background:var(--accent-ink)}
.swatches{flex-basis:100%;display:flex;gap:7px;margin-top:12px;padding-left:41px}
.list.android .swatches{padding-left:40px;gap:6px}
.swatches i{width:22px;height:22px;border-radius:50%;display:block}.swatches i.on{outline:2px solid var(--text);outline-offset:3px}
.foot{text-align:center;color:var(--dim);font-size:12px;margin-top:18px}
.m3-page{padding:0 16px}
/* saved */
.saved-list{margin:0 16px;display:flex;flex-direction:column;gap:10px}
.saved-row{display:flex;align-items:center;gap:14px;padding:10px;border-radius:16px;background:var(--surface)}
.android .saved-row{border-radius:20px}
.saved-row.cur{box-shadow:inset 0 0 0 2px var(--accent)}
.saved-strip{width:150px;height:52px;border-radius:10px;overflow:hidden;display:flex}.saved-strip i{flex:1}
.saved-meta{flex:1;display:flex;flex-direction:column}.saved-meta span{font-weight:600}.saved-meta small{color:var(--mid);font-size:13px}
.pill{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--accent);background:var(--accent-lo);padding:4px 9px;border-radius:12px}
.saved-list + .hint{bottom:30px}
`;

// ─── render ──────────────────────────────────────────────────────────────
const variants = [];
for (const p of ['ios', 'android']) {
  for (const key of Object.keys(screens)) variants.push({ p, key, theme: 'dark' });
  variants.push({ p, key: '1-generate', theme: 'light', name: '6-generate-light' });
}

await rm(build, { recursive: true, force: true });
await mkdir(build, { recursive: true });
const shots = { ios: [], android: [] };
for (const v of variants) {
  const name = v.name || v.key;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head>
<body class="${v.p} ${v.theme}">${screens[v.key](v.p)}</body></html>`;
  const file = join(build, `${v.p}-${name}.html`);
  await writeFile(file, html);
  await mkdir(join(outDir, v.p), { recursive: true });
  const png = join(outDir, v.p, `${v.p}-${name}.png`);
  execFileSync(CHROME, [
    '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--window-size=${W},${H}`,
    '--force-device-scale-factor=2', '--virtual-time-budget=3000', `--screenshot=${png}`, `file://${file}`,
  ], { stdio: 'ignore' });
  shots[v.p].push(png);
}

// overview strip per platform, half size
for (const p of ['ios', 'android']) {
  const gap = 24;
  const w = W;
  const h = H;
  const tiles = await Promise.all(shots[p].map((f) => sharp(f).resize(w, h).png().toBuffer()));
  await sharp({ create: { width: tiles.length * w + (tiles.length + 1) * gap, height: h + 2 * gap, channels: 3, background: '#0e0e10' } })
    .composite(tiles.map((input, i) => ({ input, left: gap + i * (w + gap), top: gap })))
    .png()
    .toFile(join(outDir, p, `0-${p}-overview.png`));
}
console.log('docs/mockups: ' + variants.length + ' screens + 2 overviews');
