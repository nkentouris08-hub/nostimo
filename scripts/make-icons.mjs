// Renders the bowl logo into favicon.svg and the PWA / Apple icons with system Chrome.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const p = await b.newPage()
// The brand terracotta is defined in OKLCH; let Chrome turn it into hex for files that need it.
await p.setContent('<div id=x style="width:4px;height:4px;background:oklch(0.6 0.135 40)"></div>')
const rgb = await p.$eval('#x', (el) => {
  const c = document.createElement('canvas'); c.width = c.height = 1
  const g = c.getContext('2d'); g.fillStyle = getComputedStyle(el).backgroundColor; g.fillRect(0, 0, 1, 1)
  return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)]
})
const hex = '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')
const bowl = (fg) => `<path d="M7 15h18a9 9 0 0 1-18 0Z" fill="${fg}"/><path d="M13 11c0-2 2-2 2-4M18 11c0-2 2-2 2-4" stroke="${fg}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
const round = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="${hex}"/>${bowl('#fff')}</svg>`
// Full-bleed square with the bowl inside the maskable safe zone (inner 80%).
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${hex}"/><g transform="translate(3.2 3.6) scale(0.8)">${bowl('#fff')}</g></svg>`
fs.writeFileSync('public/favicon.svg', round)
for (const [name, size, svg] of [['pwa-192.png', 192, square], ['pwa-512.png', 512, square], ['apple-touch-icon.png', 180, square]]) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await p.screenshot({ path: `public/${name}` })
}
console.log('brand hex', hex)
await b.close()
