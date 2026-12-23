// Usage: node scripts/make-icons.mjs
// Renders every icon from the tomato mark in src/components/layout/Logo.tsx. Re-run after changing the mark.
// Browsers cache icons by URL for a long time, so a new mark should also get new file names
// (bump ICON_DIR's files and the links in index.html and vite.config.ts).
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const pub = (f) => new URL(`../public/${f}`, import.meta.url).pathname
const src = readFileSync(new URL('../src/components/layout/Logo.tsx', import.meta.url), 'utf8')
const path = (k) => src.match(new RegExp(`${k}:\\s*'([^']+)'`))[1]
const P = { body: path('body'), calyx: path('calyx'), stem: path('stem') }
const TOMATO = '#d33d29', LEAF = '#467748', CREAM = '#fefaf1'
const paths = `<path d="${P.body}" fill="${TOMATO}"/><path d="${P.calyx}" fill="${LEAF}"/><path d="${P.stem}" stroke="${LEAF}" stroke-width="9" stroke-linecap="round" fill="none"/>`

// Tab icon: transparent, mark as large as the square allows (it needs every pixel at 16px).
const tab = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11.75 0 83.5 83.5">${paths}</svg>`
// App icon: cream square, mark centred and nudged down a touch because the stem makes it top-heavy.
const app = (scale) => {
  const side = 83.5 / scale
  const x = (side - 60) / 2, y = (side - 83.5) / 2 + side * 0.02
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+side.toFixed(2)} ${+side.toFixed(2)}"><rect width="100%" height="100%" fill="${CREAM}"/><g transform="translate(${+x.toFixed(2)} ${+y.toFixed(2)})">${paths}</g></svg>`
}

mkdirSync(pub('icons'), { recursive: true })
writeFileSync(pub('icons/tomato.svg'), tab)
writeFileSync(pub('favicon.svg'), tab) // the old URL, for anything that still asks for it

const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const render = async (svg, px, transparent) => {
  const p = await b.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 })
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style>${svg}`)
  const png = await p.screenshot({ omitBackground: transparent })
  await p.close()
  return png
}
const files = {
  'icons/tomato-32.png': [tab, 32, true],
  'icons/tomato-180.png': [app(0.64), 180, false],
  'apple-touch-icon.png': [app(0.64), 180, false], // iOS asks for this path on its own
  'icons/tomato-192.png': [app(0.64), 192, false],
  'icons/tomato-512.png': [app(0.64), 512, false],
  'icons/tomato-maskable-512.png': [app(0.5), 512, false], // stays inside the 80% safe circle when cropped
}
for (const [f, [svg, px, t]] of Object.entries(files)) writeFileSync(pub(f), await render(svg, px, t))

// favicon.ico for browsers that skip the SVG (and ask for /favicon.ico by default): PNGs inside an ICO wrapper.
const sizes = [16, 32, 48]
const pngs = []
for (const s of sizes) pngs.push(await render(tab, s, true))
const head = Buffer.alloc(6 + 16 * sizes.length)
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4)
let offset = head.length
sizes.forEach((s, i) => {
  const e = 6 + 16 * i
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6)
  head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12)
  offset += pngs[i].length
})
writeFileSync(pub('favicon.ico'), Buffer.concat([head, ...pngs]))
await b.close()
console.log('wrote', ['icons/tomato.svg', 'favicon.svg', ...Object.keys(files), 'favicon.ico'].join(', '))
