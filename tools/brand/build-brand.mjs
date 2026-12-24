// Builds every 1000 Evenings logo file from one definition (brand v3, Turquoise, 24 Dec 2026).
//   node tools/brand/build-brand.mjs
// Writes brand/logo/*, brand/icon/*, brand/social/og-image-1200x630.png and the landing page's icons and share image.
// PNGs are rendered with Puppeteer (installed at the project root), with Onest loaded from Google Fonts.
import {mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer';

const root = fileURLToPath(new URL('../../', import.meta.url));
const C = {
  deepLagoon: '#0A2426', // dark background, app icon tile
  ink: '#0B3533',        // logo lines and text on light
  lagoon: '#E7F6F3',     // light background
  sunLight: '#22B3A6',   // the sun on light backgrounds
  sunDark: '#5EE0D3',    // the sun on dark backgrounds
  mist: '#EAF6F5',       // logo lines and text on dark
  mistMuted: '#93B5B2',
};

// The Sunset lines symbol in a 100 × 100 box (the sun's chord at y 44, three pill lines below).
const symbolPaths = (sun, lines) => `<g transform="translate(0 -6)">
  <path d="M22 50 A28 28 0 0 1 78 50 Z" fill="${sun}"/>
  <rect x="10" y="56" width="80" height="8" rx="4" fill="${lines}"/>
  <rect x="22" y="69" width="56" height="8" rx="4" fill="${lines}"/>
  <rect x="36" y="82" width="28" height="8" rx="4" fill="${lines}"/>
</g>`;
const symbolSvg = (sun, lines) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="1000 Evenings">\n${symbolPaths(sun, lines)}\n</svg>\n`;
const appIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="1000 Evenings app icon">
  <rect width="1024" height="1024" fill="${C.deepLagoon}"/>
  <g transform="translate(212 182) scale(6)">${symbolPaths(C.sunDark, C.mist)}</g>
</svg>\n`;

const files = {
  'brand/logo/symbol.svg': symbolSvg(C.sunLight, C.ink),
  'brand/logo/symbol-on-dark.svg': symbolSvg(C.sunDark, C.mist),
  'brand/logo/symbol-mono-dark.svg': symbolSvg(C.ink, C.ink),
  'brand/logo/symbol-mono-white.svg': symbolSvg('#FFFFFF', '#FFFFFF'),
  'brand/logo/app-icon.svg': appIconSvg,
  'landing/assets/symbol.svg': symbolSvg(C.sunLight, C.ink),
};
for (const [path, svg] of Object.entries(files)) { mkdirSync(root + path.replace(/\/[^/]+$/, ''), {recursive: true}); writeFileSync(root + path, svg); }

const fonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;600&display=swap">';
const page = (body, bg = 'transparent') => `<!doctype html><html><head><meta charset="utf-8">${fonts}<style>
  html,body{margin:0;background:${bg}} body{font-family:Onest,sans-serif}
  .lock{display:inline-flex;align-items:center;gap:28px;padding:24px}
  .stack{display:inline-flex;flex-direction:column;align-items:center;gap:18px;padding:24px}
  .word{font-weight:600;letter-spacing:-0.02em;line-height:1;white-space:nowrap}
</style></head><body>${body}</body></html>`;
const sym = (sun, lines, size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100">${symbolPaths(sun, lines)}</svg>`;

const renders = [
  // Lock-ups on a transparent background.
  {out: 'brand/logo/logo-horizontal.png', html: page(`<div class="lock">${sym(C.sunLight, C.ink, 120)}<span class="word" style="font-size:96px;color:${C.ink}">1000 evenings</span></div>`), sel: '.lock'},
  {out: 'brand/logo/logo-horizontal-on-dark.png', html: page(`<div class="lock">${sym(C.sunDark, C.mist, 120)}<span class="word" style="font-size:96px;color:${C.mist}">1000 evenings</span></div>`), sel: '.lock'},
  {out: 'brand/logo/logo-stacked.png', html: page(`<div class="stack">${sym(C.sunLight, C.ink, 200)}<span class="word" style="font-size:88px;color:${C.ink}">1000 evenings</span></div>`), sel: '.stack'},
  // App icons and favicons (square, full bleed).
  ...[[1024, 'brand/icon/app-icon-1024.png'], [512, 'brand/icon/app-icon-512.png'], [512, 'landing/assets/favicon-512.png'],
    [192, 'landing/assets/favicon-192.png'], [180, 'landing/assets/apple-touch-icon.png'], [32, 'landing/assets/favicon-32.png']]
    .map(([s, out]) => ({out, size: [s, s], html: page(`<img src="data:image/svg+xml;base64,${Buffer.from(appIconSvg).toString('base64')}" width="${s}" height="${s}" style="display:block">`)})),
  // Share image for links (WhatsApp, Facebook, LinkedIn).
  ...['brand/social/og-image-1200x630.png', 'landing/assets/og-image.png'].map(out => ({out, size: [1200, 630], html: page(`
    <div style="width:1200px;height:630px;display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;background:${C.deepLagoon}">
      <div class="lock" style="padding:0">${sym(C.sunDark, C.mist, 96)}<span class="word" style="font-size:64px;color:${C.mist}">1000 evenings</span></div>
      <div style="margin-top:56px;font-size:60px;font-weight:600;letter-spacing:-0.02em;line-height:1.1;color:${C.mist}">Steady sugar,<br>on the food you love.</div>
      <div style="margin-top:28px;font-size:30px;color:${C.mistMuted}">For South Asian and vegetarian families in Australia</div>
    </div>`)})),
];

const browser = await puppeteer.launch({headless: true});
try {
  for (const r of renders) {
    const p = await browser.newPage();
    await p.setViewport({width: r.size?.[0] ?? 1400, height: r.size?.[1] ?? 600, deviceScaleFactor: 1});
    await p.setContent(r.html, {waitUntil: 'networkidle0'});
    await p.evaluate(() => document.fonts.ready);
    mkdirSync(root + r.out.replace(/\/[^/]+$/, ''), {recursive: true});
    if (r.sel) await (await p.$(r.sel)).screenshot({path: root + r.out, omitBackground: true});
    else await p.screenshot({path: root + r.out, clip: {x: 0, y: 0, width: r.size[0], height: r.size[1]}});
    await p.close();
    console.log('wrote', r.out);
  }
} finally { await browser.close(); }
