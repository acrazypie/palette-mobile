// Fills ios-xtool/Resources/ for the xtool build (docs/IOS-XTOOL.md).
// Run after `npm run build && npx cap sync ios`: it takes the web files and
// config exactly as Capacitor prepared them for the Xcode project.
import { cp, rm, mkdir, access, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'ios/App/App');
const out = join(root, 'ios-xtool/Resources');

const need = async (p, hint) => {
  try {
    await access(p);
  } catch {
    console.error(`xtool-prep: ${p} not found. ${hint}`);
    process.exit(1);
  }
};
await need(join(app, 'public/index.html'), 'Run: npm run build && npx cap sync ios');
await need(join(app, 'capacitor.config.json'), 'Run: npx cap sync ios');

// a PREVIEW build fakes Capacitor and must never reach a device
const html = await readFile(join(app, 'public/index.html'), 'utf8');
if (html.includes('preview-stub.js')) {
  console.error('xtool-prep: ios/App/App/public is a PREVIEW build. Run: npm run build && npx cap sync ios');
  process.exit(1);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(app, 'public'), join(out, 'public'), { recursive: true });
await cp(join(app, 'capacitor.config.json'), join(out, 'capacitor.config.json'));
await cp(join(app, 'config.xml'), join(out, 'config.xml'));
// the SplashScreen plugin loads an image named "Splash"; without an asset
// catalog that's a loose PNG at the bundle root (light version only)
await cp(join(root, 'assets/splash.png'), join(out, 'Splash.png'));

const config = JSON.parse(await readFile(join(out, 'capacitor.config.json'), 'utf8'));
console.log(`ios-xtool/Resources ready (${config.appId}, plugins: ${config.packageClassList.join(', ')})`);
