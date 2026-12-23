import { admin } from './http.ts'

export type CanonUnit = 'kg' | 'l' | 'piece'
export type Source = 'posokanei' | 'ai_estimate'

export interface Ingredient {
  id: string
  key: string
  name_el: string
  name_en: string
  unit: CanonUnit
  category: string
  grams_per_piece: number | null
  aliases: string[]
}

interface PriceRow {
  ingredient_id: string
  store: string | null
  price: number
  unit: CanonUnit
  captured_on: string
  source: Source
}

export interface Catalogue {
  byId: Map<string, Ingredient>
  byKey: Map<string, Ingredient>
  byName: Map<string, Ingredient>
  // per ingredient: real store prices + latest estimate
  prices: Map<string, { stores: PriceRow[]; estimate: PriceRow | null }>
}

export const norm = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()

let cache: { at: number; cat: Catalogue } | null = null

export async function loadCatalogue(force = false): Promise<Catalogue> {
  if (!force && cache && Date.now() - cache.at < 5 * 60_000) return cache.cat
  // The API caps every response at 1000 rows, so page through both tables.
  const all = async <T>(table: string, cols: string): Promise<T[]> => {
    const out: T[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from(table).select(cols).order(table === 'ingredients' ? 'key' : 'ingredient_id').range(from, from + 999)
      if (error) throw new Error(`catalogue load failed: ${error.message}`)
      out.push(...((data ?? []) as T[]))
      if (!data || data.length < 1000) return out
    }
  }
  const [ings, prices] = await Promise.all([
    all<Ingredient>('ingredients', 'id,key,name_el,name_en,unit,category,grams_per_piece,aliases'),
    all<PriceRow>('latest_prices', 'ingredient_id,store,price,unit,captured_on,source'),
  ])
  const cat: Catalogue = { byId: new Map(), byKey: new Map(), byName: new Map(), prices: new Map() }
  for (const i of ings as Ingredient[]) {
    cat.byId.set(i.id, i)
    cat.byKey.set(i.key, i)
    for (const n of [i.name_el, i.name_en, ...(i.aliases ?? [])]) cat.byName.set(norm(n), i)
  }
  for (const p of prices as PriceRow[]) {
    const e = cat.prices.get(p.ingredient_id) ?? { stores: [], estimate: null }
    if (p.source === 'posokanei' && p.store) e.stores.push({ ...p, price: Number(p.price) })
    else e.estimate = { ...p, price: Number(p.price) }
    cat.prices.set(p.ingredient_id, e)
  }
  cache = { at: Date.now(), cat }
  return cat
}

// Compact list for the AI prompt: "key: english / greek".
// One line per catalogue item, with its unit price, so the model can aim at a euro target per tier.
export function catalogueForPrompt(cat: Catalogue) {
  return [...cat.byKey.values()]
    .map((i) => {
      const p = unitPrice(cat, i.id)
      return `${i.key}: ${i.name_en} / ${i.name_el} (${p ? `€${p.price.toFixed(2)}/${i.unit}` : i.unit})`
    })
    .join('\n')
}

export function findIngredient(cat: Catalogue, key?: string | null, name?: string | null): Ingredient | null {
  if (key && cat.byKey.has(key)) return cat.byKey.get(key)!
  if (name) {
    const n = norm(name)
    if (cat.byName.has(n)) return cat.byName.get(n)!
    // strip simple plural / descriptor endings: "ντοματες ωριμες" -> try word by word
    for (const w of n.split(' ')) if (w.length > 3 && cat.byName.has(w)) return cat.byName.get(w)!
  }
  return null
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export const r2 = (n: number) => Math.round(n * 100) / 100

/** Typical unit price: median of real store prices if we have any, else the latest AI estimate. */
export function unitPrice(cat: Catalogue, ingredientId: string): { price: number; source: Source; date: string | null } | null {
  const p = cat.prices.get(ingredientId)
  if (!p) return null
  if (p.stores.length) {
    const date = p.stores.map((s) => s.captured_on).sort().at(-1) ?? null
    return { price: median(p.stores.map((s) => s.price)), source: 'posokanei', date }
  }
  if (p.estimate) return { price: p.estimate.price, source: 'ai_estimate', date: null }
  return null
}

/** Converts a recipe amount into the catalogue unit. `grams` is the AI's gram/ml equivalent for the whole line. */
export function toCanonical(ing: Ingredient, quantity: number, unit: string, grams: number | null): number | null {
  const u = unit.toLowerCase()
  if (ing.unit === 'piece') {
    if (['pcs', 'pc', 'piece', 'pieces', 'τεμ', 'τεμάχια', 'bunch', 'ματσάκι', 'clove', 'σκελίδα'].includes(u)) {
      // a garlic clove is ~1/10 of a head
      if (['clove', 'σκελίδα'].includes(u)) return quantity / 10
      return quantity
    }
    if (grams && ing.grams_per_piece) return grams / ing.grams_per_piece
    if (grams) return Math.max(grams / 100, 0.1)
    return quantity
  }
  // kg or l
  if (u === 'g' || u === 'ml') return quantity / 1000
  if (u === 'kg' || u === 'l') return quantity
  if (grams) return grams / 1000
  if (['pcs', 'pc', 'piece', 'pieces'].includes(u) && ing.grams_per_piece) return (quantity * ing.grams_per_piece) / 1000
  return null
}

/** Store comparison for a set of (ingredient, canonical quantity) lines. */
export function storeTotals(cat: Catalogue, lines: { ingredient_id: string | null; quantity_canonical: number | null; est_price: number }[]) {
  const stores = new Map<string, { total: number; real: number }>()
  const allStores = new Set<string>()
  for (const p of cat.prices.values()) for (const s of p.stores) allStores.add(s.store!)
  for (const st of allStores) stores.set(st, { total: 0, real: 0 })
  for (const l of lines) {
    const real = l.ingredient_id ? cat.prices.get(l.ingredient_id)?.stores ?? [] : []
    for (const st of allStores) {
      const hit = real.find((r) => r.store === st)
      const e = stores.get(st)!
      if (hit && l.quantity_canonical != null) {
        e.total += hit.price * l.quantity_canonical
        e.real += 1
      } else e.total += l.est_price
    }
  }
  return [...stores.entries()]
    .map(([store, v]) => ({ store, total: r2(v.total), real_items: v.real, items: lines.length }))
    .sort((a, b) => a.total - b.total)
}
