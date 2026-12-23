// End-to-end for the planner extras and reviews: heart a meal, drag a meal to another day, every chart view,
// then rate a recipe and write a review. Signs up a throwaway rls.e2e user: delete it afterwards.
// Usage: BASE=http://localhost:5173 node scripts/e2e-planner-reviews.mjs <outdir>
import { chromium } from 'playwright-core'
const out = process.argv[2] ?? '.'
const BASE = process.env.BASE ?? 'http://localhost:5173'
const email = `rls.e2e.${Date.now()}@nostimo-test.dev`
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
await ctx.addInitScript(() => localStorage.setItem('nostimo.lang', 'el'))
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
const step = (s) => console.log('·', s)
const next = () => page.getByRole('button', { name: /Επόμενο/ }).click()

await page.goto(`${BASE}/auth?mode=signup&next=/planner`)
await page.fill('#email', email)
await page.fill('#password', 'test-password-123')
await page.click('button[type=submit]')
await page.waitForURL('**/planner', { timeout: 15000 })
await page.getByRole('button', { name: /Μία εβδομάδα/ }).click()
await next()
await page.getByRole('button', { name: /^3/ }).click()
await next()
await next()
await next()
await page.getByRole('button', { name: /Φτιάξε το πρόγραμμα/ }).click()
const t0 = Date.now()
await page.waitForURL(/\/planner\/[0-9a-f-]{36}$/, { timeout: 150000 })
await page.waitForSelector('text=Σύνολο ημέρας')
step(`plan generated in ${((Date.now() - t0) / 1000).toFixed(1)}s`)

// Heart
const day1 = page.locator('article').nth(0)
const heart = day1.locator('li').first().getByRole('button', { name: 'Αποθήκευση', exact: true })
await heart.click()
await page.waitForTimeout(1200)
step(`heart pressed: ${await heart.getAttribute('aria-pressed')}`)

// Drag day 1's first meal (breakfast) onto day 3
const title = (n, i) => page.locator('article').nth(n).locator('li').nth(i).locator('a').innerText()
const [a1, c1] = [await title(0, 0), await title(2, 0)]
const src = await day1.locator('li').first().boundingBox()
const dst = await page.locator('article').nth(2).locator('header').boundingBox()
await page.mouse.move(src.x + 30, src.y + src.height / 2)
await page.mouse.down()
await page.mouse.move(src.x + 60, src.y + src.height / 2 + 10, { steps: 5 })
await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2 + 40, { steps: 15 })
await page.screenshot({ path: `${out}/drag-mid.png` })
await page.mouse.up()
await page.waitForTimeout(2500)
const [a2, c2] = [await title(0, 0), await title(2, 0)]
step(`drag: day1 "${a1}" -> "${a2}", day3 "${c1}" -> "${c2}" ${a2 === c1 && c2 === a1 ? 'SWAPPED' : 'NOT SWAPPED'}`)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('text=Σύνολο ημέρας')
step(`after reload: day1 "${await title(0, 0)}" (saved: ${(await title(0, 0)) === c1})`)

// Charts
const charts = page.locator('section[aria-label="Γραφήματα"]')
await charts.scrollIntoViewIfNeeded()
await page.waitForTimeout(800)
for (const [i, v] of ['Θερμίδες', 'Κόστος ανά μέρα', 'Σύνολο ξοδέματος', 'Μακροθρεπτικά', 'Ανά γεύμα'].entries()) {
  await charts.getByRole('radio', { name: v }).click()
  await page.waitForTimeout(500)
  const box = await charts.locator('svg.recharts-surface').first().boundingBox().catch(() => null)
  if (box) await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.6)
  await page.waitForTimeout(300)
  step(`chart "${v}": ${await charts.locator('p').first().innerText()}`)
  await charts.screenshot({ path: `${out}/chart-${i}.png` })
}
await charts.getByRole('button', { name: /Πίνακας/ }).click()
step(`table rows: ${await charts.locator('tbody tr').count()}`)

// Rate + review
await page.locator('article').nth(0).locator('li a').first().click()
await page.waitForURL(/\/recipe\//)
await page.getByRole('button', { name: '4/5' }).scrollIntoViewIfNeeded()
await page.getByRole('button', { name: '4/5' }).click()
await page.waitForSelector('text=Η γνώμη σου μας ενδιαφέρει', { timeout: 8000 })
step('review card opened after rating')
await page.locator('textarea').fill('Πολύ νόστιμο, λίγο περισσότερο αλάτι την επόμενη φορά.')
await page.getByRole('button', { name: /Στείλε την κριτική/ }).click()
await page.waitForSelector('text=Πολύ νόστιμο, λίγο περισσότερο αλάτι', { timeout: 8000 })
const reviewBox = page.locator('li', { hasText: 'Πολύ νόστιμο' }).first()
step(`review listed: "${(await reviewBox.innerText()).replace(/\n/g, ' | ')}"`)
await page.locator('section', { hasText: 'Βαθμολόγησε τη συνταγή' }).last().screenshot({ path: `${out}/review.png` })
console.log(errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'no console errors')
console.log('user:', email)
await b.close()
