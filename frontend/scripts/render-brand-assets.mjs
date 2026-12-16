// Renders the MiZeMi brand images (logo, favicons, iOS icon and splash) from
// one HTML/SVG source, so they stay in step. Run: node scripts/render-brand-assets.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const font = readFileSync(new URL('../node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2', import.meta.url)).toString('base64')

const people = `
<svg viewBox="30 10 140 104" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dee5a"/><stop offset="1" stop-color="#1fae3c"/></linearGradient>
    <linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4ff5e"/><stop offset="1" stop-color="#2fd343"/></linearGradient>
  </defs>
  <g fill="url(#side)">
    <circle cx="63" cy="56" r="15"/><path d="M39 100C39 83 49 75 63 75s24 8 24 25q0 4-4 4H43q-4 0-4-4Z"/>
    <circle cx="137" cy="56" r="15"/><path d="M113 100c0-17 10-25 24-25s24 8 24 25q0 4-4 4h-40q-4 0-4-4Z"/>
  </g>
  <g fill="url(#mid)" stroke="BG" stroke-width="5" paint-order="stroke">
    <circle cx="100" cy="41" r="19"/><path d="M70 102c0-23 14-36 30-36s30 13 30 36q0 6-6 6H76q-6 0-6-6Z"/>
  </g>
</svg>`

const page = (size, { background, mark, pad = 0 }) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: F; src: url(data:font/woff2;base64,${font}); font-weight: 300 700; }
html, body { margin: 0; width: ${size}px; height: ${size}px; background: ${background}; }
body { display: grid; place-items: center; }
.logo { width: ${size - pad * 2}px; display: grid; justify-items: center; }
.logo svg { width: ${mark ? 78 : 60}%; display: block; filter: drop-shadow(0 0 ${size * 0.03}px rgb(80 255 90 / 45%)); }
.word { font: 700 ${(size - pad * 2) * 0.275}px/1 F; letter-spacing: -.01em; color: #fff; transform: skewX(-9deg); margin-top: ${(size - pad * 2) * 0.012}px; white-space: nowrap; }
.word i { font-style: normal; color: #7dee4a; }
.swoosh { width: 62%; height: ${(size - pad * 2) * 0.03}px; margin-top: ${(size - pad * 2) * 0.03}px; border-radius: 50%;
  background: radial-gradient(ellipse at 50% 0, #9dff5a 0, #2fd343 45%, transparent 70%); }
</style><div class="logo">${people.replace('BG', background === 'transparent' ? '#04150e' : '#06231a')}${mark ? '' : '<div class="word">MiZeM<i>i</i></div><div class="swoosh"></div>'}</div>`

const dark = 'radial-gradient(circle at 50% 38%, #0d4a2c 0, #06231a 48%, #03140d 100%)'
const ios = '../ios/App/App/Assets.xcassets'
const jobs = [
  ['../src/assets/mizemi-logo.png', 1254, { background: 'transparent', pad: 20 }],
  ['../public/favicon-32.png', 32, { background: dark, mark: true }],
  ['../public/favicon-192.png', 192, { background: dark, mark: true, pad: 14 }],
  ['../public/apple-touch-icon.png', 180, { background: dark, mark: true, pad: 14 }],
  [`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, { background: dark, pad: 130 }],
  [`${ios}/Splash.imageset/splash-2732x2732.png`, 2732, { background: dark, pad: 900 }],
  [`${ios}/Splash.imageset/splash-2732x2732-1.png`, 2732, { background: dark, pad: 900 }],
  [`${ios}/Splash.imageset/splash-2732x2732-2.png`, 2732, { background: dark, pad: 900 }],
]

const browser = await chromium.launch()
for (const [path, size, options] of jobs) {
  const tab = await browser.newPage({ viewport: { width: size, height: size } })
  await tab.setContent(page(size, options))
  await tab.evaluate(() => document.fonts.ready)
  await tab.screenshot({ path: new URL(path, import.meta.url).pathname, omitBackground: options.background === 'transparent' })
  await tab.close()
}
await browser.close()
