# Google Play listing: Palette

Paste the text blocks as they are (Play shows plain text, so there's no Markdown inside them).

## App name (30 max, this one is 25)

```
Palette: Colour Generator
```

"Palette" alone is crowded on Play; the suffix helps search. The name on the phone stays "Palette".

## Short description (80 max, this one is 78)

```
Harmonious colour palettes in one tap. Check contrast, export to code. No ads.
```

## Full description (4000 max)

```
Pick a base colour and a harmony, lock the colours you love and shuffle the rest. Palette makes colour schemes that go together, checks they're readable, and hands them to you as code.

HARMONIOUS BY DESIGN
• Nine harmonies: analogous, monochromatic, complementary, split complementary, triadic, tetradic, square, shades & tints, and "surprise me"
• Lock any colour and generate again: the new ones still match
• 2 to 10 colours, hold and drag to reorder
• Shake your phone to generate (optional)

EVERY COLOUR, JUST RIGHT
• Fine-tune any colour with hue, saturation and lightness
• An 11-step shade ramp (50–950) for every colour
• WCAG contrast on white and on black, and a grade on every swatch
• A name for every colour

SEE IT THROUGH OTHER EYES
Preview your palette as people with protanopia, deuteranopia or tritanopia see it, or in greyscale.

FROM A PHOTO
Pick a photo and Palette finds its main colours. The photo is read on your phone and never uploaded.

STRAIGHT TO CODE
• Export to CSS variables, SCSS, Tailwind, JSON, a plain array or SVG
• Save a PNG of the palette, or send the file to any app
• Copy colours as HEX, RGB or HSL
• Share a link that opens the palette on the web

KEEP THE ONES YOU LOVE
Save palettes on your device and open them again with a tap. Undo and redo everything.

MAKE IT YOURS
• Light and dark themes, or follow the system
• Ten accent colours
• English, Italiano, Français, Deutsch, Español and 日本語

PRIVATE BY DESIGN
No ads, no account, no tracking. Everything is stored on your device and the app works fully offline.

Free. If you find it useful, you can support development on Ko-fi.
```

## Italiano (it-IT)

Play Console → Main store listing → Manage translations → add Italian (it-IT). Graphics: `it/`.

App name (30 max):

```
Palette: generatore di colori
```

Short description (80 max, this one is 80):

```
Palette armoniose in un tocco. Verifica il contrasto, esporta in codice. Gratis.
```

Full description (4000 max):

```
Scegli un colore di base e un'armonia, blocca i colori che ami e rimescola gli altri. Palette crea combinazioni che stanno bene insieme, controlla che siano leggibili e te le consegna in codice.

ARMONIOSE PER COSTRUZIONE
• Nove armonie: analoga, monocromatica, complementare, complementare divisa, triadica, tetradica, quadrata, sfumature e tinte, e "sorprendimi"
• Blocca un colore e genera di nuovo: i nuovi continuano ad abbinarsi
• Da 2 a 10 colori, tieni premuto e trascina per riordinarli
• Scuoti il telefono per generare (facoltativo)

OGNI COLORE, AL PUNTO GIUSTO
• Regola qualsiasi colore con tinta, saturazione e luminosità
• Una scala di 11 sfumature (50–950) per ogni colore
• Contrasto WCAG su bianco e su nero, e un voto su ogni campione
• Un nome per ogni colore

GUARDALA CON ALTRI OCCHI
Vedi la tua palette come la vede chi ha protanopia, deuteranopia o tritanopia, oppure in scala di grigi.

DA UNA FOTO
Scegli una foto e Palette ne trova i colori principali. La foto viene letta sul telefono e non viene mai caricata online.

DRITTO NEL CODICE
• Esporta in variabili CSS, SCSS, Tailwind, JSON, un semplice array o SVG
• Salva un PNG della palette, o invia il file a qualsiasi app
• Copia i colori in HEX, RGB o HSL
• Condividi un link che apre la palette sul web

TIENI QUELLE CHE AMI
Salva le palette sul dispositivo e riaprile con un tocco. Annulla e ripeti ogni modifica.

FALLA TUA
• Tema chiaro e scuro, o quello di sistema
• Dieci colori principali
• Italiano, English, Français, Deutsch, Español e 日本語

PRIVATA PER SCELTA
Niente pubblicità, niente account, niente tracciamento. Tutto resta sul tuo dispositivo e l'app funziona completamente offline.

Gratis. Se ti è utile, puoi sostenerne lo sviluppo su Ko-fi.
```

## Graphics (in this folder)

| Play Console field | File | Size |
|---|---|---|
| App icon | `icon-512.png` | 512 × 512 |
| Feature graphic | `feature-graphic.png` | 1024 × 500 |
| Phone screenshots | `phone/01…05.png` | 1080 × 1920 (9:16) |
| 7-inch tablet screenshots | `tablet7/01…05.png` | 1152 × 2048 (9:16) |
| 10-inch tablet screenshots | `tablet10/01…05.png` | 1620 × 2880 (9:16) |

Italian (it-IT) versions of the feature graphic and every screenshot are in `it/`, with the same file names and sizes (the app UI and the captions are in Italian). The icon has no text, so `icon-512.png` works for both.

The tablet screenshots show the phone layout in a larger frame, as color-game-mobile's do. Foldable screenshots are optional, so none are included.

To rebuild them: `store/src/capture.sh <en|it> store/src/raw/<lang>` on the emulator (with a debug build installed), then `node store/src/make.mjs`.

## App content (Play Console › Policy › App content)

- **Privacy policy:** https://apps.egenesio.com/palette/privacy (terms: https://apps.egenesio.com/palette/terms). No trailing slash: with one, both pages 404. The text lives in the landing-apps repo, `js/legal/palette.js`.
- **Ads:** No.
- **App access:** All functionality is available without special access.
- **Target audience:** 13+ (a design tool, not made for children).
- **Data safety:**
  - Does the app collect or share user data? **No.**
  - Everything (palettes, settings) is stored on the device. A photo picked for "From a photo" is read on the device through Android's photo picker and never leaves it.
  - Permissions in the build: `INTERNET` (Capacitor default; the app itself makes no requests, Settings links open in the browser) and `VIBRATE` (haptics). No camera, storage or location permission.
- **Content rating:** IARC questionnaire, category "Utility, productivity, communication": no violence, no user interaction, no data sharing, no purchases.

## Other fields

- Category: Apps → Art & Design (or Tools). Tags: Design, Colour, Productivity.
- Website: https://apps.egenesio.com/palette
- Email: required by Play; use the one in your developer account.
