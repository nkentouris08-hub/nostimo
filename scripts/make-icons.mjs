// Usage: node scripts/make-icons.mjs
// Writes public/favicon.svg and renders the PNG app icons (apple-touch, PWA, maskable) from the tomato mark
// in src/components/layout/Logo.tsx. Re-run after changing the mark.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'

const src = readFileSync(new URL('../src/components/layout/Logo.tsx', import.meta.url), 'utf8')
const path = (k) => src.match(new RegExp(`${k}:\\s*'([^']+)'`))[1]
const P = { body: path('body'), calyx: path('calyx'), stem: path('stem') }
const TOMATO = '#d33d29', LEAF = '#467748', CREAM = '#fefaf1'

// The mark is 60 x 83.5; centre it in a square, nudged down a touch because the stem makes it top-heavy.
const square = (scale, bg) => {
  const side = 83.5 / scale
  const x = (side - 60) / 2, y = (side - 83.5) / 2 + side * 0.02
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+side.toFixed(2)} ${+side.toFixed(2)}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}<g transform="translate(${+x.toFixed(2)} ${+y.toFixed(2)})"><path d="${P.body}" fill="${TOMATO}"/><path d="${P.calyx}" fill="${LEAF}"/><path d="${P.stem}" stroke="${LEAF}" stroke-width="9" stroke-linecap="round" fill="none"/></g></svg>`
}

// Tab icon: transparent, mark as large as the square allows (no nudge, it needs every pixel at 16px).
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11.75 0 83.5 83.5"><path d="${P.body}" fill="${TOMATO}"/><path d="${P.calyx}" fill="${LEAF}"/><path d="${P.stem}" stroke="${LEAF}" stroke-width="9" stroke-linecap="round" fill="none"/></svg>`
writeFileSync(new URL('../public/favicon.svg', import.meta.url), fav)

const pngs = [
  ['apple-touch-icon.png', 180, 0.64],
  ['pwa-192.png', 192, 0.64],
  ['pwa-512.png', 512, 0.64],
  ['pwa-maskable-512.png', 512, 0.5], // stays inside the 80% safe circle when the OS crops it
]
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
for (const [file, px, scale] of pngs) {
  const p = await b.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 })
  await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${square(scale, CREAM)}`)
  await p.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname })
  await p.close()
}
await b.close()
console.log('wrote favicon.svg and', pngs.map(([f]) => f).join(', '))
