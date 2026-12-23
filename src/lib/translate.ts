import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { callFunction } from '@/lib/supabase'

// Every recipe is written in one language. When it's shown in the other one, we use the translation kept in
// recipes.i18n, or ask the server to make it (once per recipe and language, then it's stored for everyone).

export type AppLang = 'el' | 'en'
export const currentLang = (): AppLang => (i18n.resolvedLanguage === 'en' ? 'en' : 'el')

export interface Overlay {
  title: string
  description: string | null
  tags: string[]
  ingredients: Record<string, string>
  steps: Record<string, string>
}

interface Translatable {
  id: string
  lang?: AppLang | string | null
  i18n?: Partial<Record<AppLang, Overlay>> | null
  title: string
}

const needsTranslation = (r: Translatable, lang: AppLang) => Boolean(r.lang) && r.lang !== lang && !r.i18n?.[lang]

export function applyOverlay<T extends Translatable>(r: T, o: Overlay | undefined): T {
  if (!o) return r
  const x = r as T & {
    description?: string | null
    tags?: string[] | null
    recipe_ingredients?: { id: string; name: string }[]
    recipe_steps?: { id: string; text: string }[]
  }
  return {
    ...r,
    title: o.title || r.title,
    ...('description' in x ? { description: o.description ?? x.description } : {}),
    ...('tags' in x ? { tags: o.tags?.length ? o.tags : x.tags } : {}),
    ...(x.recipe_ingredients ? { recipe_ingredients: x.recipe_ingredients.map((l) => (o.ingredients?.[l.id] ? { ...l, name: o.ingredients[l.id] } : l)) } : {}),
    ...(x.recipe_steps ? { recipe_steps: x.recipe_steps.map((s) => (o.steps?.[s.id] ? { ...s, text: o.steps[s.id] } : s)) } : {}),
  }
}

// One request per recipe and language per session, even with polling pages and several components asking.
const pending = new Map<string, Promise<Overlay | undefined>>()

async function fetchTranslations(lang: AppLang, ids: string[]): Promise<Record<string, Overlay>> {
  const fresh = ids.filter((id) => !pending.has(`${lang}:${id}`))
  for (let i = 0; i < fresh.length; i += 12) {
    const chunk = fresh.slice(i, i + 12)
    const call = callFunction<{ translations: Record<string, Overlay> }>('translate-recipes', { lang, recipe_ids: chunk })
      .then((r) => r.translations ?? {})
      .catch(() => ({}) as Record<string, Overlay>) // keep the original text if translation fails
    for (const id of chunk) {
      const p = call.then((t) => t[id])
      pending.set(`${lang}:${id}`, p)
      // A failed one may be tried again on a later visit.
      p.then((o) => { if (!o) pending.delete(`${lang}:${id}`) })
    }
  }
  const out: Record<string, Overlay> = {}
  await Promise.all(ids.map(async (id) => { const o = await pending.get(`${lang}:${id}`); if (o) out[id] = o }))
  return out
}

/** Recipes in the current app language. Waits for any missing translation (a few seconds, the first time only). */
export async function localise<T extends Translatable>(list: T[]): Promise<T[]> {
  const lang = currentLang()
  const missing = list.filter((r) => needsTranslation(r, lang)).map((r) => r.id)
  const got = missing.length ? await fetchTranslations(lang, [...new Set(missing)]) : {}
  return list.map((r) => (r.lang && r.lang !== lang ? applyOverlay(r, r.i18n?.[lang] ?? got[r.id]) : r))
}

/** Same, as a hook over recipes already on screen: shows them straight away and swaps in the translation when it lands. */
export function useLocalised<T extends Translatable>(list: T[]): { items: T[]; translating: boolean } {
  const { i18n: inst } = useTranslation() // re-render on a language switch
  const lang: AppLang = inst.resolvedLanguage === 'en' ? 'en' : 'el'
  const missing = useMemo(() => [...new Set(list.filter((r) => needsTranslation(r, lang)).map((r) => r.id))].sort(), [list, lang])
  const q = useQuery({
    queryKey: ['translate', lang, missing.join(',')],
    enabled: missing.length > 0,
    queryFn: () => fetchTranslations(lang, missing),
    staleTime: Infinity,
    gcTime: 60 * 60_000,
  })
  const items = useMemo(() => list.map((r) => (r.lang && r.lang !== lang ? applyOverlay(r, r.i18n?.[lang] ?? q.data?.[r.id]) : r)), [list, lang, q.data])
  return { items, translating: missing.length > 0 && q.isFetching }
}
