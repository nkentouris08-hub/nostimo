// End-to-end: sign up a throwaway user, build a list, fit it to budget, save, tick, reload offline.
// Usage: node scripts/e2e-list.mjs <outdir>   (delete the rls.e2e user afterwards)
import { chromium } from 'playwright-core'
const out = process.argv[2] ?? '.'
const BASE = process.env.BASE ?? 'http://localhost:5173'
const email = `rls.e2e.${Date.now()}@nostimo-test.dev`
const sel = [
  { recipe_id: '9c8e6eb3-c6a3-4dcf-9e05-b5b32e81ae26', title: 'Μακαρονάδα με γαρίδες', servings: 4, base_servings: 4, image_url: '/img/tier-medium.webp' },
  { recipe_id: '13891973-5713-4500-a13c-811871fc1c67', title: 'Κοτόπουλο με πατάτες', servings: 4, base_servings: 4, image_url: '/img/tier-high.webp' },
]
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
await ctx.addInitScript((s) => { if (!localStorage.getItem('nostimo.selection')) localStorage.setItem('nostimo.selection', s) }, JSON.stringify(sel))
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const step = (s) => console.log('·', s)

await page.goto(`${BASE}/auth?mode=signup&next=/list`)
await page.fill('#email', email)
await page.fill('#password', 'test-password-123')
await page.click('button[type=submit]')
await page.waitForURL('**/list', { timeout: 15000 })
step('signed up, on /list')

await page.getByRole('button', { name: /Επόμενο/ }).click()
await page.getByLabel('Budget').fill('20')
await page.getByRole('button', { name: /Επόμενο/ }).click()
await page.locator('label', { hasText: 'Ελαιόλαδο' }).first().click()
step('step 3: olive oil marked as at home')
await page.getByRole('button', { name: /Φτιάξε τη λίστα|Build/ }).click()
await page.waitForSelector('text=Σύνολο')
const before = await page.locator('[role=progressbar]').locator('xpath=../..').innerText()
step('result: ' + before.replace(/\n/g, ' | ').slice(0, 120))

await page.getByRole('button', { name: 'Χώρεσέ τη στο budget' }).click()
await page.waitForSelector('text=/Αποδοχή|Δεν πέφτει/', { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${out}/list-fail.png`, fullPage: true }); throw e })
const sug = await page.locator('section', { hasText: 'Αποδοχή' }).first().innerText()
step('suggestions:\n' + sug.slice(0, 600))
await page.screenshot({ path: `${out}/list-fit.png`, fullPage: true })
await page.getByRole('button', { name: 'Αποδοχή' }).first().click()
const after = await page.locator('[role=progressbar]').locator('xpath=../..').innerText()
step('after accepting one: ' + after.replace(/\n/g, ' | ').slice(0, 120))

await page.getByRole('button', { name: /Αποθήκευση λίστας|Save list/ }).click()
await page.waitForURL(/\/list\/[0-9a-f-]{36}$/, { timeout: 15000 })
const listUrl = page.url()
step('saved: ' + listUrl)
await page.waitForSelector('text=Διαθέσιμη offline')
await page.locator('button[role=checkbox]').first().click()
await page.locator('button[role=checkbox]').nth(1).click()
await page.waitForLoadState('networkidle')
await page.waitForTimeout(1500)
await page.screenshot({ path: `${out}/list-saved.png`, fullPage: true })

await ctx.setOffline(true)
await page.reload().catch(() => {})
await page.waitForTimeout(2500)
const offlineText = await page.locator('main, body').first().innerText().catch(() => '')
step('offline reload shows list: ' + /Διαθέσιμη offline/.test(offlineText) + ' | checked kept: ' + (await page.locator('button[role=checkbox][data-state=checked]').count()))
await page.screenshot({ path: `${out}/list-offline.png` })
await ctx.setOffline(false)
console.log('console errors:', errors.filter((e) => !/Failed to fetch|ERR_INTERNET_DISCONNECTED|net::/.test(e)).slice(0, 5))
console.log('user:', email)
await b.close()
