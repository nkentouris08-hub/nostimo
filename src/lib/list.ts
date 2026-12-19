import { CATEGORIES, type Category } from '@/config'
import i18n from '@/i18n'
import { eur, qty } from '@/lib/format'
import type { PriceSource, RecipeFull } from '@/lib/types'
import type { SelectionItem } from '@/state/selection'

export interface ListLine {
  key: string
  ingredient_id: string | null
  name: string
  quantity: number
  unit: string
  quantity_canonical: number | null
  category: Category
  est_price: number
  price_source: PriceSource
  price_date: string | null
  recipes: string[]
  checked?: boolean
}

export interface Suggestion {
  id: string
  item_key: string
  type: 'substitute' | 'reduce' | 'drop'
  old_name: string
  new_name: string
  new_quantity: number
  new_unit: string
  new_price: number
  new_source: PriceSource
  new_ingredient_id: string | null
  new_quantity_canonical: number | null
  saves: number
  reason: string
}

const normName = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const r2 = (n: number) => Math.round(n * 100) / 100

// One line per ingredient (and unit) across every picked recipe, scaled to the chosen servings.
export function mergeLines(recipes: RecipeFull[], picks: SelectionItem[]): ListLine[] {
  const map = new Map<string, ListLine>()
  for (const pick of picks) {
    const r = recipes.find((x) => x.id === pick.recipe_id)
    if (!r) continue
    const f = (pick.servings / (r.servings || 1)) * (pick.times ?? 1)
    for (const l of r.recipe_ingredients) {
      const key = `${l.ingredient_id ?? normName(l.name)}|${l.unit}`
      const cur = map.get(key)
      if (cur) {
        cur.quantity += l.quantity * f
        cur.est_price += l.est_price * f
        cur.quantity_canonical = cur.quantity_canonical != null && l.quantity_canonical != null ? cur.quantity_canonical + l.quantity_canonical * f : null
        if (l.price_source !== 'posokanei') cur.price_source = 'ai_estimate'
        if (!cur.recipes.includes(r.title)) cur.recipes.push(r.title)
      } else {
        map.set(key, {
          key,
          ingredient_id: l.ingredient_id,
          name: l.name,
          quantity: l.quantity * f,
          unit: l.unit,
          quantity_canonical: l.quantity_canonical != null ? l.quantity_canonical * f : null,
          category: (CATEGORIES as readonly string[]).includes(l.category) ? l.category : 'other',
          est_price: l.est_price * f,
          price_source: l.price_source,
          price_date: l.price_date,
          recipes: [r.title],
        })
      }
    }
  }
  return [...map.values()].map((l) => ({ ...l, est_price: r2(l.est_price) }))
}

export function applySuggestion(lines: ListLine[], s: Suggestion): ListLine[] {
  if (s.type === 'drop') return lines.filter((l) => l.key !== s.item_key)
  return lines.map((l) => {
    if (l.key !== s.item_key) return l
    if (s.type === 'reduce') {
      const ratio = s.new_quantity / (l.quantity || 1)
      return { ...l, quantity: s.new_quantity, est_price: s.new_price, quantity_canonical: l.quantity_canonical != null ? l.quantity_canonical * ratio : null }
    }
    return {
      ...l,
      name: s.new_name,
      quantity: s.new_quantity,
      unit: s.new_unit,
      est_price: s.new_price,
      price_source: s.new_source,
      price_date: s.new_source === 'posokanei' ? l.price_date : null,
      ingredient_id: s.new_ingredient_id,
      quantity_canonical: s.new_quantity_canonical,
    }
  })
}

export const listTotal = (lines: ListLine[]) => r2(lines.reduce((s, l) => s + l.est_price, 0))

export function byCategory(lines: ListLine[]) {
  return CATEGORIES.map((c) => ({ category: c, lines: lines.filter((l) => l.category === c) })).filter((g) => g.lines.length)
}

export function listToText(title: string, lines: ListLine[]) {
  const out = [title, '']
  for (const g of byCategory(lines)) {
    out.push(i18n.t(`categories.${g.category}`).toUpperCase())
    for (const l of g.lines) out.push(`${l.checked ? '☑' : '☐'} ${l.name}: ${qty(l.quantity, l.unit)} (~${eur(l.est_price)})`)
    out.push('')
  }
  out.push(`${i18n.t('common.total')}: ${eur(listTotal(lines))}`)
  return out.join('\n')
}

// ---- Offline copies of saved lists (the PWA reads these when there is no network) ----
export interface SavedList {
  id: string
  title: string
  budget: number | null
  total: number
  created_at: string
  recipes: { recipe_id: string; title: string; servings: number }[]
  lines: ListLine[]
}

const LIST_KEY = (id: string) => `nostimo.list.${id}`
const INDEX_KEY = 'nostimo.lists'

export function cacheList(list: SavedList) {
  try {
    localStorage.setItem(LIST_KEY(list.id), JSON.stringify(list))
    const idx = cachedIndex().filter((x) => x.id !== list.id)
    idx.unshift({ id: list.id, title: list.title, total: list.total, created_at: list.created_at })
    localStorage.setItem(INDEX_KEY, JSON.stringify(idx.slice(0, 30)))
  } catch {
    /* storage full or blocked: the online copy still works */
  }
}

export function cachedList(id: string): SavedList | null {
  try {
    return JSON.parse(localStorage.getItem(LIST_KEY(id)) ?? 'null')
  } catch {
    return null
  }
}

export function cachedIndex(): { id: string; title: string; total: number; created_at: string }[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function uncacheList(id: string) {
  localStorage.removeItem(LIST_KEY(id))
  localStorage.setItem(INDEX_KEY, JSON.stringify(cachedIndex().filter((x) => x.id !== id)))
}
