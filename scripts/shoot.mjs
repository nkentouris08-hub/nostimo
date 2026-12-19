// Usage: node scripts/shoot.mjs <url> <outprefix> [--lang en]
// Screenshots a page at mobile and desktop widths with system Chrome and prints console errors.
import { chromium } from 'playwright-core'
const [url, out = 'shot'] = process.argv.slice(2)
const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : null
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
for (const [name, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1366, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 })
  if (lang) await ctx.addInitScript((l) => localStorage.setItem('nostimo.lang', l), lang)
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}-${name}.png`, fullPage: process.argv.includes('--full') })
  console.log(`${name}: ${errors.length ? 'ERRORS\n  ' + errors.join('\n  ') : 'no console errors'}`)
  await ctx.close()
}
await browser.close()
