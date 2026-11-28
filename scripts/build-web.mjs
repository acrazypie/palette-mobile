// Copies the generator from the `web/` submodule into `www/` for Capacitor.
// Plain Node, no bundler. The web repo stays the single source of truth.
import { cp, rm, mkdir, access, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// WEB_DIR lets you test an unpublished local checkout of the web repo,
// e.g. WEB_DIR=../colorPaletteGenerator npm run sync
const src = process.env.WEB_DIR ? resolve(root, process.env.WEB_DIR) : join(root, 'web');
const out = join(root, 'www');

// Only these go into the app. CNAME, favicon.ico at the root (icons/ has its
// own), README*.md and LICENSE are intentionally left out.
const INCLUDE = ['index.html', 'css', 'js', 'lang', 'fonts', 'icons'];

try {
  await access(join(src, 'index.html'));
} catch {
  console.error(`${join(src, 'index.html')} not found. Run: git submodule update --init`);
  process.exit(1);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

for (const entry of INCLUDE) {
  await cp(join(src, entry), join(out, entry), { recursive: true });
}

// The generator uses relative paths (css/style.css, js/app.js, lang/en.json),
// and Capacitor serves www/ at the origin root, so they resolve as on the site.

const indexPath = join(out, 'index.html');
let html = await readFile(indexPath, 'utf8');
const inject = (anchor, snippet, where) => {
  const at = html.indexOf(anchor);
  if (at === -1) throw new Error(`build-web: "${anchor}" not found in index.html`);
  const pos = where === 'before' ? at : at + anchor.length;
  html = html.slice(0, pos) + snippet + html.slice(pos);
};

// App-only files from native/ → www/native/, hooked into index.html:
// bridge.js runs before any of the generator's scripts, app.css after
// style.css, the UI scripts after theme.js (deferred, so they run before the
// js/app.js module). Each is injected only once it exists (Phase 3+).
const nativeDir = join(root, 'native');
const hasNative = (f) => existsSync(join(nativeDir, f));
if (existsSync(nativeDir)) {
  await cp(nativeDir, join(out, 'native'), { recursive: true });
}
if (hasNative('bridge.js')) {
  inject('<script', '<script src="native/bridge.js"></script>\n        ', 'before');
}
if (hasNative('app.css')) {
  // style.css carries a cache-busting query (?v=N) that changes over time
  const m = html.match(/<link rel="stylesheet" href="css\/style\.css[^"]*" \/>/);
  if (!m) throw new Error('build-web: css/style.css link not found in index.html');
  inject(m[0], '\n        <link rel="stylesheet" href="native/app.css" />', 'after');
}
const uiScripts = ['strings.js', 'updates.js', 'ui.js'].filter(hasNative);
if (uiScripts.length) {
  const tags = uiScripts.map((f) => `\n        <script src="native/${f}" defer></script>`).join('');
  inject('<script src="js/theme.js" defer></script>', tags, 'after');
}

// PREVIEW=ios|android: fake Capacitor so the app UI can be checked in a
// desktop browser (python3 -m http.server -d www). Never use for real builds.
const preview = process.env.PREVIEW;
if (preview) {
  if (!['ios', 'android'].includes(preview)) throw new Error('PREVIEW must be ios or android');
  await cp(join(root, 'scripts/preview-stub.js'), join(out, 'preview-stub.js'));
  // before the first script (the inline theme script, or bridge.js once it exists)
  inject('<script', `<script src="preview-stub.js" data-platform="${preview}"></script>\n        `, 'before');
  console.log(`PREVIEW build for ${preview} — do not sync this into the native projects`);
}
await writeFile(indexPath, html);

console.log(`Copied ${INCLUDE.join(', ')} from ${src} → www/`);
