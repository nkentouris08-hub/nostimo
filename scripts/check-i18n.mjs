// Fails if el.json and en.json do not have exactly the same keys, or any value is empty.
import fs from 'node:fs'
const load = (l) => JSON.parse(fs.readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url)))
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, p + k + '.') : [[p + k, v]]))
const el = new Map(flat(load('el'))), en = new Map(flat(load('en')))
const problems = []
for (const k of el.keys()) if (!en.has(k)) problems.push(`missing in en: ${k}`)
for (const k of en.keys()) if (!el.has(k)) problems.push(`missing in el: ${k}`)
for (const [m, name] of [[el, 'el'], [en, 'en']]) for (const [k, v] of m) if (typeof v === 'string' && !v.trim()) problems.push(`empty in ${name}: ${k}`)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`i18n ok: ${el.size} keys in both languages`)
