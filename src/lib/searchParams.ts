import type { SearchFilters } from '@/lib/types'

// Search filters live in the URL so results can be shared, bookmarked and restored with Back.
const list = (v: string | null) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : [])

export function filtersFromParams(p: URLSearchParams): SearchFilters | null {
  const budget = Number(p.get('budget'))
  const people = Number(p.get('people'))
  if (!(budget > 0) || !(people > 0)) return null
  return {
    budget,
    people,
    occasion: p.get('occasion') || 'everyday',
    diets: list(p.get('diet')),
    exclusions: list(p.get('avoid')),
    max_minutes: Number(p.get('time')) || null,
    cuisine: p.get('cuisine') || null,
    have: list(p.get('have')),
    dish: p.get('dish')?.trim().slice(0, 60) || null,
  }
}

export function filtersToParams(f: SearchFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.dish?.trim()) p.set('dish', f.dish.trim())
  p.set('budget', String(f.budget))
  p.set('occasion', f.occasion)
  p.set('people', String(f.people))
  if (f.diets?.length) p.set('diet', f.diets.join(','))
  if (f.exclusions?.length) p.set('avoid', f.exclusions.join(','))
  if (f.max_minutes) p.set('time', String(f.max_minutes))
  if (f.cuisine) p.set('cuisine', f.cuisine)
  if (f.have?.length) p.set('have', f.have.join(','))
  return p
}
