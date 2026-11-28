// Builds the Google Play graphics in store/ from the raw app captures in
// store/src/raw/{en,it} (made with store/src/capture.sh on the emulator).
//   node store/src/make.mjs           (CHROME=… to point at another build)
// Screenshots: a two-line Syne headline over the app in a phone frame, the
// same layout as color-game-mobile's, at the three 9:16 sizes Play takes.
// Feature graphic: icon, wordmark, tagline and the app, 1024 × 500.
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir, tmpdir } from 'node:os';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const store = join(root, 'store');
const build = join(tmpdir(), 'palette-store');
const CHROME =
  process.env.CHROME ||
  join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

// the orange of the P icon (scripts/make-assets.mjs); the app itself uses chalk
const ACCENT = '#f2994c';
const BG = '#1b1b1b';

const SHOTS = ['01-generate', '02-edit', '03-export', '04-saved', '05-settings'];
const CAPTIONS = {
  en: [
    ['Free · no ads · offline', 'Palettes in', 'one tap.'],
    ['Hue · shades · contrast', 'Every colour,', 'just right.'],
    ['CSS · Tailwind · JSON · PNG', 'Straight', 'to code.'],
    ['Saved on your device', 'Keep the ones', 'you love.'],
    ['Light & dark · six languages', 'Make it', 'yours.'],
  ],
  it: [
    ['Gratis · senza pubblicità · offline', 'Palette in', 'un tocco.'],
    ['Tinta · sfumature · contrasto', 'Ogni colore,', 'al punto giusto.'],
    ['CSS · Tailwind · JSON · PNG', 'Dritto', 'nel codice.'],
    ['Salvate sul tuo dispositivo', 'Tieni quelle', 'che ami.'],
    ['Chiaro e scuro · sei lingue', 'Fallo', 'tuo.'],
  ],
};
const TAGLINE = { en: 'Harmonious colour palettes', it: 'Palette di colori armoniose' };
const SIZES = { phone: 1, tablet7: 1152 / 1080, tablet10: 1.5 }; // 1080×1920, 1152×2048, 1620×2880

const font = (f) => 'file://' + join(root, 'web/fonts', f);
const CSS = `
@font-face{font-family:Syne;src:url(${font('syne-latin-700-normal.woff2')});font-weight:700}
@font-face{font-family:"DM Mono";src:url(${font('dm-mono-latin-400-normal.woff2')})}
*{margin:0;box-sizing:border-box}
body{background:${BG};color:#efefef;overflow:hidden;position:relative}
.glow{position:absolute;border-radius:50%;filter:blur(120px);background:${ACCENT};opacity:.16}
.eyebrow{font:400 30px/1 "DM Mono";letter-spacing:.18em;text-transform:uppercase;color:${ACCENT}}
.h{font:700 96px/1.02 Syne;letter-spacing:-.025em}
.h span{color:${ACCENT};display:block}
.phone{position:absolute;border:2px solid #333336;border-radius:64px;overflow:hidden;background:#000;box-shadow:0 40px 120px rgba(0,0,0,.5)}
.phone img{display:block;width:100%}
`;

function screenshotHtml(lang, i) {
  const [eyebrow, l1, l2] = CAPTIONS[lang][i];
  const img = 'file://' + join(here, 'raw', lang, SHOTS[i] + '.png');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}
body{width:1080px;height:1920px}
.cap{position:absolute;left:84px;top:96px;right:84px}
.cap .h{margin-top:30px}
.phone{left:210px;top:470px;width:660px}
</style></head><body>
<i class="glow" style="width:900px;height:900px;left:90px;top:900px"></i>
<div class="cap"><p class="eyebrow">${eyebrow}</p><h1 class="h">${l1}<span>${l2}</span></h1></div>
<div class="phone"><img src="${img}"></div>
</body></html>`;
}

function featureHtml(lang) {
  const icon = 'file://' + join(root, 'assets/icon-only.png');
  const img = 'file://' + join(here, 'raw', lang, '01-generate.png');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}
body{width:1024px;height:500px}
.icon{position:absolute;left:64px;top:174px;width:152px;height:152px;border-radius:36px;border:1px solid #333336}
.word{position:absolute;left:252px;top:168px;font:700 92px/1 Syne;letter-spacing:-.03em}
.word span{color:${ACCENT}}
.tag{position:absolute;left:256px;top:290px;font:400 17px/1 "DM Mono";letter-spacing:.2em;text-transform:uppercase;color:${ACCENT}}
.phone{left:716px;top:60px;width:270px;border-radius:38px}
</style></head><body>
<i class="glow" style="width:520px;height:520px;left:600px;top:40px"></i>
<img class="icon" src="${icon}">
<p class="word">Pal<span>ette.</span></p>
<p class="tag">${TAGLINE[lang]}</p>
<div class="phone"><img src="${img}"></div>
</body></html>`;
}

function render(html, file, w, h, scale) {
  execFileSync(CHROME, [
    '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--window-size=${w},${h}`, `--force-device-scale-factor=${scale}`, '--virtual-time-budget=3000',
    `--screenshot=${file}`, 'file://' + html,
  ], { stdio: 'ignore' });
}

await rm(build, { recursive: true, force: true });
await mkdir(build, { recursive: true });
let n = 0;
for (const lang of ['en', 'it']) {
  const base = lang === 'en' ? store : join(store, 'it');
  for (let i = 0; i < SHOTS.length; i++) {
    const html = join(build, `${lang}-${i}.html`);
    await writeFile(html, screenshotHtml(lang, i));
    for (const [dir, scale] of Object.entries(SIZES)) {
      await mkdir(join(base, dir), { recursive: true });
      const out = join(base, dir, SHOTS[i] + '.png');
      render(html, out, 1080, 1920, scale);
      // Play rejects images with an alpha channel in some fields; keep them opaque
      const buf = await sharp(out).removeAlpha().png().toBuffer();
      await writeFile(out, buf);
      n++;
    }
  }
  const fhtml = join(build, `${lang}-feature.html`);
  await writeFile(fhtml, featureHtml(lang));
  const fout = join(base, 'feature-graphic.png');
  render(fhtml, fout, 1024, 500, 1);
  await writeFile(fout, await sharp(fout).removeAlpha().png().toBuffer());
  n++;
}
await sharp(join(root, 'assets/icon-only.png')).resize(512, 512).removeAlpha().png().toFile(join(store, 'icon-512.png'));
console.log(`store/: ${n} graphics + icon-512.png`);
