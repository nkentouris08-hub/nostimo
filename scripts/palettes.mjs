// Usage: node scripts/palettes.mjs <base-url> <outdir>
// Renders the landing page and a results page in a few candidate palettes (CSS variable overrides only)
// and stitches each into one side-by-side comparison image.
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const [base = 'http://localhost:5173', out = 'design/palettes'] = process.argv.slice(2)
const P = {
  'A · Τερακότα (τωρινό)': '',
  'B · Ντομάτα & κρέμα': `--primary: oklch(0.58 0.19 31); --ring: oklch(0.58 0.19 31 / 60%); --background: oklch(0.985 0.012 85); --card: oklch(0.997 0.005 85); --popover: oklch(0.997 0.005 85); --terracotta-soft: oklch(0.94 0.045 38); --accent: oklch(0.95 0.025 60); --muted: oklch(0.962 0.012 80); --secondary: oklch(0.962 0.012 80); --border: oklch(0.905 0.014 80); --foreground: oklch(0.22 0.02 35);`,
  'C · Ελιά & κρέμα': `--primary: oklch(0.48 0.08 128); --ring: oklch(0.48 0.08 128 / 60%); --background: oklch(0.98 0.015 90); --card: oklch(0.995 0.006 90); --popover: oklch(0.995 0.006 90); --terracotta-soft: oklch(0.94 0.035 125); --accent: oklch(0.95 0.02 110); --muted: oklch(0.96 0.012 95); --secondary: oklch(0.96 0.012 95); --border: oklch(0.9 0.015 95); --foreground: oklch(0.24 0.02 120);`,
  'D · Αιγαίο': `--primary: oklch(0.47 0.14 258); --ring: oklch(0.47 0.14 258 / 60%); --background: oklch(0.99 0.004 240); --card: oklch(1 0 0); --popover: oklch(1 0 0); --terracotta-soft: oklch(0.95 0.03 250); --accent: oklch(0.955 0.015 245); --muted: oklch(0.965 0.006 245); --secondary: oklch(0.965 0.006 245); --border: oklch(0.91 0.01 245); --foreground: oklch(0.22 0.03 255);`,
}
const pages = { landing: '/', results: '/search?dish=%CE%BA%CE%B1%CF%81%CE%BC%CF%80%CE%BF%CE%BD%CE%AC%CF%81%CE%B1&budget=15&occasion=everyday&people=2' }
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const shots = {}
for (const [page, path] of Object.entries(pages)) {
  shots[page] = []
  for (const [name, vars] of Object.entries(P)) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 })
    const p = await ctx.newPage()
    await p.goto(base + path, { waitUntil: 'networkidle' })
    if (vars) await p.addStyleTag({ content: `:root { ${vars} }` })
    await p.waitForTimeout(page === 'results' ? 2500 : 500)
    const file = `${out}/${page}-${Object.keys(P).indexOf(name)}.png`
    await p.screenshot({ path: file })
    shots[page].push([name, file])
    await ctx.close()
  }
}
// Stitch: 2 x 2 grid per page, labelled.
for (const [page, list] of Object.entries(shots)) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const p = await ctx.newPage()
  const cells = list.map(([name, file]) => `<figure><figcaption>${name}</figcaption><img src="data:image/png;base64,${readFileSync(file).toString('base64')}"></figure>`).join('')
  await p.setContent(`<style>body{margin:0;padding:24px;background:#1e1e1e;font:600 22px system-ui;color:#fff}main{display:grid;grid-template-columns:1fr 1fr;gap:20px}figure{margin:0}figcaption{margin:0 0 8px}img{width:100%;border-radius:10px;display:block}</style><main>${cells}</main>`)
  await p.screenshot({ path: `${out}/compare-${page}.png`, fullPage: true })
  await ctx.close()
}
await browser.close()
console.log('done')
