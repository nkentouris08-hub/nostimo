// Builds the ingredient catalogue + price seed migration from a PosoKanei snapshot.
// Usage: node scripts/build-seed.mjs <snapshot.json> [--report]
// Writes supabase/migrations/20261218000100_seed_catalogue.sql
import fs from 'node:fs'
import { CATALOGUE } from './catalogue.mjs'

const snapPath = process.argv[2]
const report = process.argv.includes('--report')
const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'))
const SNAP_DATE = snap.date // e.g. 2026-11-18

const STORE_MAP = {
  sklavenitis: 'sklavenitis', ab_vasilopoulos: 'ab', masoutis: 'masoutis', lidl: 'lidl', mymarket: 'mymarket',
  kritikos: 'kritikos', galaxias: 'galaxias', halkiadakis: 'chalkiadakis', synka: 'synka', market_in: 'marketin', bazaar: 'bazaar',
}
const UNIT_MAP = { kg: 'kg', Kg: 'kg', L: 'l', l: 'l', pcs: 'piece' }

export const norm = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/\s+/g, ' ').trim()
// \b doesn't work on Greek letters in JS regex: a \b before a letter means "not preceded by a letter",
// anywhere else it means "not followed by a letter".
const wordRx = (p) => {
  if (!p) return null
  const out = norm(p).replace(/\\b(?=\p{L})/gu, '(?<!\\p{L})').replace(/\\b/g, '(?!\\p{L})')
  return new RegExp(out, 'u')
}

// Categories that are never cooking ingredients (pet food, baby, toiletries, household).
const NON_FOOD = new RegExp(norm('γατα|σκυλος|βρεφικ|μωρομαντ|πανες|ρουχα|μαλλια|σωμα|στοματικ|χαρτικ|εντομοκτον|μπανιο|κουζινα|ξυρισμα|γυναικεια φροντιδα|προφυλακτ'), 'u')

const quantile = (a, q) => {
  const s = [...a].sort((x, y) => x - y)
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}
// Each chain's typical budget option: the 30th percentile of matching products there.
const STORE_Q = 0.3

const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const r2 = (n) => Math.round(n * 100) / 100

const products = snap.products
  .filter((p) => (p.available_countries || []).includes('GR'))
  .map((p) => ({ ...p, _n: norm(p.name), _c: norm(`${p.category || ''} ${p.subcategory || ''}`), _u: UNIT_MAP[p.unit] }))
  .filter((p) => !NON_FOOD.test(p._c))

const sql = []
const esc = (s) => String(s).replace(/'/g, "''")
const arr = (a = []) => `array[${a.map((x) => `'${esc(x)}'`).join(',')}]::text[]`
const lines = []
let realCount = 0

for (const it of CATALOGUE) {
  sql.push(
    `insert into public.ingredients (key, name_el, name_en, unit, category, grams_per_piece, aliases) values ('${it.key}', '${esc(it.el)}', '${esc(it.en)}', '${it.unit}', '${it.cat}', ${it.gpp ?? 'null'}, ${arr([norm(it.el), norm(it.en), ...(it.aliases || []).map(norm)])}) on conflict (key) do update set name_el = excluded.name_el, name_en = excluded.name_en, unit = excluded.unit, category = excluded.category, grams_per_piece = excluded.grams_per_piece, aliases = excluded.aliases;`,
  )
  // Baseline AI estimate for every ingredient (store-agnostic)
  sql.push(
    `insert into public.price_snapshots (ingredient_id, store, price, unit, captured_on, source) select id, null, ${it.est}, '${it.unit}', '${SNAP_DATE}', 'ai_estimate' from public.ingredients where key = '${it.key}';`,
  )
  if (!it.m) continue
  const inc = wordRx(it.m.inc), exc = wordRx(it.m.exc), mcat = it.mcat ? new RegExp(norm(it.mcat), 'u') : null
  let hits = products.filter((p) => p._u === it.unit && inc.test(p._n) && !(exc && exc.test(p._n)) && !(mcat && !mcat.test(p._c + ' ' + p._n)))
  // price per unit across all GR retailers
  const all = hits.flatMap((p) => p.retailer_prices.filter((rp) => rp.country === 'GR' && rp.price_normalized > 0).map((rp) => rp.price_normalized))
  if (all.length < 2) {
    lines.push(`--  ${it.key}: ${hits.length} products, not enough, estimate only`)
    continue
  }
  const mid = median(all)
  // drop outliers: more than 3x off the overall median (multipacks with wrong units, premium oddities)
  const ok = (v) => v > mid / 3 && v < mid * 3
  const byStore = {}
  for (const p of hits) {
    for (const rp of p.retailer_prices) {
      const store = STORE_MAP[rp.retailer]
      if (!store || rp.country !== 'GR' || !(rp.price_normalized > 0) || !ok(rp.price_normalized)) continue
      ;(byStore[store] ||= []).push(rp.price_normalized)
    }
  }
  const stores = Object.entries(byStore)
  for (const [store, vals] of stores) {
    sql.push(
      `insert into public.price_snapshots (ingredient_id, store, price, unit, captured_on, source, products_sampled) select id, '${store}', ${r2(quantile(vals, STORE_Q))}, '${it.unit}', '${SNAP_DATE}', 'posokanei', ${vals.length} from public.ingredients where key = '${it.key}';`,
    )
    realCount++
  }
  const storeMed = stores.map(([s, v]) => `${s}=${r2(quantile(v, STORE_Q))}`).join(' ')
  lines.push(`ok  ${it.key} [${it.unit}] est=${it.est} real_median=${r2(mid)} products=${hits.length} stores=${stores.length}  ${storeMed}`)
  if (report) for (const p of hits.slice(0, 6)) lines.push(`      · ${p.name} (${p.unit_quantity}${p.unit}) ${p.price_stats?.min_unit_price}`)
}

const header = `-- Generated by scripts/build-seed.mjs from the PosoKanei snapshot of ${SNAP_DATE} (spyrosavl/posokanei archive).
-- Real prices are each chain's 30th-percentile price of matching products (a typical budget option), per canonical unit. Estimates are AI-estimated typical prices.
alter table public.price_snapshots drop constraint if exists price_snapshots_store_check;
alter table public.price_snapshots add constraint price_snapshots_store_check check (store in ('sklavenitis','ab','masoutis','lidl','mymarket','kritikos','galaxias','chalkiadakis','synka','marketin','bazaar'));
delete from public.price_snapshots where captured_on = '${SNAP_DATE}';
`
fs.writeFileSync(new URL('../supabase/migrations/20261218000100_seed_catalogue.sql', import.meta.url), header + sql.join('\n') + '\n')
console.log(lines.join('\n'))
console.log(`\n${CATALOGUE.length} ingredients, ${realCount} real store prices, snapshot ${SNAP_DATE}`)
