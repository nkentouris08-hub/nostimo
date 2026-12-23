import { STORES, type StoreKey } from '@/config'
import i18n from '@/i18n'
import type { StorePrice } from '@/lib/types'

export interface PricedLine {
  ingredient_id: string | null
  quantity_canonical: number | null
  est_price: number
}

export interface StoreTotal {
  store: StoreKey
  name: string
  total: number
  real: number
  items: number
}

// Same rule as the server: a line uses the store's real price when it has one, else its own estimate.
// Only stores with at least one real price are listed, cheapest first.
// Chain name in the current language. Read at render time, so a language switch shows it straight away.
export function storeName(key: string) {
  const s = STORES.find((x) => x.key === key)
  if (!s) return key
  return i18n.resolvedLanguage === 'en' ? s.name_en : s.name
}

export function storeTotals(lines: PricedLine[], prices: StorePrice[], factor = 1): StoreTotal[] {
  const by = new Map<string, Map<string, number>>()
  for (const p of prices) {
    if (!by.has(p.store)) by.set(p.store, new Map())
    by.get(p.store)!.set(p.ingredient_id, p.price)
  }
  const out: StoreTotal[] = []
  for (const s of STORES) {
    const map = by.get(s.key)
    if (!map) continue
    let total = 0
    let real = 0
    for (const l of lines) {
      const price = l.ingredient_id ? map.get(l.ingredient_id) : undefined
      if (price != null && l.quantity_canonical != null) {
        total += price * l.quantity_canonical
        real += 1
      } else total += l.est_price
    }
    if (real > 0) out.push({ store: s.key, name: s.name, total: Math.round(total * factor * 100) / 100, real, items: lines.length })
  }
  return out.sort((a, b) => a.total - b.total)
}
