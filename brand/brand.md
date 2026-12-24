# 1000 Evenings: Brand Guidelines

**Version 3, 24 December 2026. Logo: Sunset lines (unchanged shape). Colours: Turquoise (Lagoon and Deep Lagoon), with Blue as the second app theme.**
Version 2 (Nightfall and amber) is retired; its files are in `brand/archive/v2-sunset-amber/`. Version 1 (The Evening Walk) is in `brand/archive/`.

---

## 1. Brand overview
* **What it is:** a calm, encouraging blood sugar wellness app for South Asian and vegetarian families in Australia.
* **Positioning:** for South Asian and vegetarian families in Australia who want steadier blood sugar, 1000 Evenings is the wellness app that works with the food they already cook, linking meals and evening walks to their readings.
* **Core idea:** evenings are when it matters most. Dinner is the biggest meal, the walk after dinner is the habit that helps most, families cook and eat together, and a good evening sets up a steadier morning. "1000" stands for a long, healthy life of evenings to come.
* **Tagline:** *Steady sugar, on the food you love.*
* **Audience:** Sri Lankan, Indian, Pakistani, Bangladeshi and Nepali families in Australia (35–65), often the person who cooks for the household, plus vegetarians of any background.
* **Personality:** calm, warm, encouraging, grown-up. Trustworthy without looking clinical. Never preachy, never "diet culture".

---

## 2. Logo: Sunset lines

* **The symbol:** a half sun resting on the horizon, with its reflection in three rounded lines that get shorter. Flat shapes, no gradients. In version 3 the sun is turquoise.
* **Lock-ups:**
  * **Symbol only:** app icon, favicon, social avatar, and in the app beside every page title.
  * **Horizontal:** symbol left, wordmark right. Gap: about one "0" width.
  * **Stacked:** symbol centred above the wordmark.
* **Wordmark:** `1000 evenings`, lowercase, Onest SemiBold (600), letter spacing −2%.
* **Colour versions:**
  * On light: Ink lines, Sun Turquoise sun (`brand/logo/symbol.svg`).
  * On dark: Mist lines, Turquoise sun (`symbol-on-dark.svg`).
  * One colour: all Ink (`symbol-mono-dark.svg`) or all white (`symbol-mono-white.svg`).
  * App icon: Deep Lagoon tile, Mist lines, Turquoise sun (`app-icon.svg`, `brand/icon/app-icon-1024.png`). The Android launcher icon uses the same colours, with a one-colour version for themed icons.
  * In the app the symbol takes the theme's colours: the sun is the accent (teal, turquoise or blue), the lines are the text colour.

### Minimum size
* Symbol: 16 px (digital) / 6 mm (print).
* Horizontal lock-up: 120 px wide (digital) / 30 mm (print).

### Clear space
* Lock-ups: at least the width of one "0" in "1000" on every side.
* Symbol alone: at least 20% of its width on every side.

---

## 3. Colour palette

| Name | Hex | Job |
| :--- | :--- | :--- |
| **Deep Lagoon** | `#0A2426` | Dark background, app icon tile, share images |
| **Ink** | `#0B3533` | Main text and logo lines on light |
| **Lagoon** | `#E7F6F3` | Light page background |
| **Teal** | `#0D7A71` | Buttons, links and the key number on light. Text-safe |
| **Turquoise** | `#5EE0D3` | The sun and the key number on dark |
| **Sun Turquoise** | `#22B3A6` | The sun on light backgrounds. A fill only, never text |
| **Mist** | `#EAF6F5` | Text and logo lines on dark |
| **Gold** | `#E7A332` light, `#F2C14E` dark | Meals, and nothing else |
| **Coral** | `#D2453A` light, `#FF8A7A` dark | A glucose spike (above 10 mmol/L), and nothing else |

Supporting text: **Lagoon Grey** `#466764` on light, **Mist Grey** `#93B5B2` on dark. Cards are white on light and `#103236` on dark.

**Second app theme, Blue:** Sky `#EAF3FD` and Blue Hour `#12284A` backgrounds, with blue `#1F6CC8` (light) and `#8CCBFF` (dark) as the accent. Gold and coral keep the same jobs. The brand itself (website, store listing, share images) uses Turquoise only.

**Contrast (WCAG):** Ink on Lagoon 12.0:1, on white 13.4:1. Lagoon Grey on Lagoon 5.6:1. White on Teal 5.2:1; Teal on Lagoon 4.7:1. Mist on Deep Lagoon 14.7:1; Mist Grey 7.3:1; Turquoise 10.1:1. Coral on white 4.5:1; on a dark card 6.0:1. Sun Turquoise on Lagoon is 2.3:1, which is why it's a fill only.

`npm run test:contrast` in `app/` checks the app's themes against these thresholds.

---

## 4. Typography (Google Fonts, SIL Open Font License)
* **Wordmark and everything else:** Onest. Regular (400) for text, Medium (500) for labels, SemiBold (600) for headings and the wordmark.
* **Numbers that matter** (glucose readings, rises, steps): JetBrains Mono, Medium (500), so they line up like an instrument.
* **Size:** body text 17 px in the app, for readers aged 35–65.

Retired from version 2: Outfit, Figtree and Plus Jakarta Sans.

---

## 5. Do's and don'ts
1. **Do** keep the four shapes exactly as drawn. **Don't** add a gradient, a fourth line, an outline or a shadow.
2. **Do** use Coral only to flag a glucose spike, and Gold only for meals. **Don't** use either for buttons, banners or general errors.
3. **Do** use the on-dark or one-colour versions on photos and dark backgrounds.
4. **Do** give the logo generous space. **Don't** stretch, rotate or recolour the sun outside the palette.
5. **Don't** add medical icons (crosses, blood drops, syringes, heartbeat lines), religious or national symbols, or clichéd patterns (mandalas, paisley, henna).

---

## 6. Files
All logo files are made by `node tools/brand/build-brand.mjs` from one definition, so they always match.
* `brand/logo/`: `symbol.svg`, `symbol-on-dark.svg`, `symbol-mono-dark.svg`, `symbol-mono-white.svg`, `app-icon.svg`, `logo-horizontal.png`, `logo-horizontal-on-dark.png`, `logo-stacked.png`
* `brand/icon/`: `app-icon-1024.png`, `app-icon-512.png`
* `brand/social/`: `og-image-1200x630.png` (also `landing/assets/og-image.png`)
* The website's favicons and touch icon are written to `landing/assets/` by the same script.
* Still to make: outlined-text SVG versions of the lock-ups (the PNGs use live Onest text), and the photography and onboarding images from the image prompt.
