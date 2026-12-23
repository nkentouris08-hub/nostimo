// Usage: node scripts/logo-preview.mjs [base-url] [outdir]
// Renders the tomato-ó wordmark and app icons at real sizes on one sheet, so the mark can be judged
// as people will see it (header, footer, browser tab, home screen). Needs the dev server for the fonts.
import { chromium } from 'playwright-core'
const [base = 'http://localhost:5173', out = 'design/logo'] = process.argv.slice(2)

// One unit = 0.01em of the heading font at weight 800. Baseline sits at y = 82, the body bottoms out at 83.5
// (round letters overshoot the baseline), the stem tip reaches about where the font's own accent does.
const BODY = 'M30 32.6C46.4 32.6 59 42.6 59 57.2C59 72 46.4 83.5 30 83.5C13.6 83.5 1 72 1 57.2C1 42.6 13.6 32.6 30 32.6Z'
const CALYX = 'M30 29C24.8 31 17.8 33.2 9.4 40.4C16 38.8 19.6 38.3 22.6 37.9C21.4 41 19.8 44.4 18.6 48C23.8 44.2 27.2 41.2 30 39.6C32.8 41.2 36.2 44.2 41.4 48C40.2 44.4 38.6 41 37.4 37.9C40.4 38.3 44 38.8 50.6 40.4C42.2 33.2 35.2 31 30 29Z'
let STEM = 'M30 33Q31.6 20 41.4 9.4'
let SW = 9
let uid = 0
// leaf: colour of calyx and stem. gap: background-independent cut between calyx and body (one-colour use).
const mark = (body, leaf, extra = '', gap = false) => {
  const id = 'm' + uid++
  const cut = gap ? `<mask id="${id}"><rect width="60" height="84" fill="#fff"/><path d="${CALYX}" fill="#000" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="${STEM}" stroke="#000" stroke-width="12" stroke-linecap="round" fill="none"/></mask>` : ''
  return `<svg viewBox="0 0 60 83.5" ${extra}>${cut}<path d="${BODY}" fill="${body}" ${gap ? `mask="url(#${id})"` : ''}/><path d="${CALYX}" fill="${leaf}"/><path d="${STEM}" stroke="${leaf}" stroke-width="${SW}" stroke-linecap="round" fill="none"/></svg>`
}
const word = (size, leaf, fg = '#231714', body = '#d33d29', gap = false) =>
  `<span class="wm" style="font-size:${size}px;color:${fg}">n${mark(body, leaf, 'class="o"', gap)}stimo</span>`
// Square icon: mark centred optically (the stem makes the box top-heavy, so nudge it down a little).
const icon = (px, bg, body, leaf, gap = false, radius = 0.22) => {
  const s = 0.64 * px
  return `<span class="ic" style="width:${px}px;height:${px}px;background:${bg};border-radius:${radius * px}px">${mark(body, leaf, `style="height:${s}px;margin-top:${0.02 * px}px"`, gap)}</span>`
}
const fav = (px, body, leaf, gap = false) => `<span class="fv" style="width:${px}px;height:${px}px">${mark(body, leaf, 'style="height:100%"', gap)}</span>`

const T = '#d33d29', G = '#467748', CREAM = '#fefaf1', INK = '#231714'
const variant = (name, leaf, gap = false, stem = STEM, sw = 9) => (STEM = stem, SW = sw, `
  <section>
    <h2>${name}</h2>
    <div class="row cream">${word(24, leaf, undefined, undefined, gap)}<span class="note">header 24px</span></div>
    <div class="row cream">${word(64, leaf, undefined, undefined, gap)}</div>
    <div class="row cream big">${word(150, leaf, undefined, undefined, gap)}</div>
    <div class="row dark">${word(40, leaf, CREAM, undefined, gap)}<span class="note" style="color:#bbb">on dark</span></div>
    <div class="row tabs">
      <span class="tab light">${fav(16, T, leaf, gap)}<i>Nostimo</i></span>
      <span class="tab darkt">${fav(16, T, leaf, gap)}<i>Nostimo</i></span>
      ${fav(32, T, leaf, gap)}${fav(48, T, leaf, gap)}
    </div>
    <div class="row icons">
      ${icon(120, CREAM, T, leaf, gap)}${icon(120, INK, T, leaf, gap)}${icon(120, '#fff', T, leaf, gap)}
      ${icon(60, CREAM, T, leaf, gap)}${icon(60, INK, T, leaf, gap)}${icon(60, '#fff', T, leaf, gap)}
    </div>
  </section>`)

const html = `<style>
  body{margin:0;padding:28px;background:#e9e6e0;font:500 14px 'Inter Variable',system-ui;color:#231714}
  main{display:grid;grid-template-columns:1fr 1fr;gap:28px}
  section{background:#fff;border-radius:16px;padding:20px;display:grid;gap:12px}
  h2{margin:0;font:700 18px 'Inter Variable'}
  .row{display:flex;align-items:center;gap:22px;padding:14px 18px;border-radius:12px}
  .cream{background:${CREAM}} .big{padding:26px 18px} .dark{background:#231714}
  .tabs{background:#f1efea} .icons{background:#f1efea;align-items:flex-end}
  .wm{font-family:'Commissioner Variable';font-weight:800;letter-spacing:-0.025em;line-height:1;white-space:nowrap}
  .wm .o{display:inline;height:0.835em;width:0.6em;vertical-align:-0.015em;margin-right:-0.025em}
  .ic{display:inline-flex;align-items:center;justify-content:center;box-shadow:0 1px 3px #0002}
  .fv{display:inline-flex} .note{font-size:12px;color:#777}
  .tab{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:9px 9px 0 0;font-size:12px}
  .tab i{font-style:normal} .light{background:#fff} .darkt{background:#35363a;color:#eee}
</style><main>${variant('C2 · short thick stem, ~25°', G, false, 'M30 33Q31.6 20 41.4 9.4', 9)}${variant('C3 · accent slant, ~40°', G, false, 'M29.5 33.5Q33 22 47.5 11.5', 9)}</main>`

const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 })
await p.goto(base + '/', { waitUntil: 'networkidle' })
await p.evaluate(async (h) => {
  await document.fonts.load('800 40px "Commissioner Variable"')
  document.body.innerHTML = h
}, html)
await p.waitForTimeout(300)
await p.screenshot({ path: `${out}/logo-sheet.png`, fullPage: true })
// A close crop of the big wordmark next to the real font's "ó", to check size and baseline.
await p.evaluate(() => {
  const s = document.querySelector('.big .wm')
  s.insertAdjacentHTML('afterend', `<span class="wm" style="font-size:150px;color:#231714;opacity:.85">nóstimo</span>`)
})
await p.locator('.big').first().screenshot({ path: `${out}/logo-vs-font.png` })
await b.close()
console.log('done')
