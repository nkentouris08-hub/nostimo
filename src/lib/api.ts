import { useQuery } from '@tanstack/react-query'
import i18n from '@/i18n'
import type { GenerateResponse, RecipeFull, SearchFilters, StorePrice } from '@/lib/types'
import { callFunction, supabase } from '@/lib/supabase'
import { currentLang, localise } from '@/lib/translate'

export const FULL_SELECT =
  '*, recipe_ingredients(id,ingredient_id,name,quantity,unit,quantity_canonical,optional,category,est_price,price_source,price_date,position), recipe_steps(id,position,text,image_url)'

export function sortParts(r: RecipeFull): RecipeFull {
  return {
    ...r,
    recipe_ingredients: [...(r.recipe_ingredients ?? [])].sort((a, b) => a.position - b.position),
    recipe_steps: [...(r.recipe_steps ?? [])].sort((a, b) => a.position - b.position),
  }
}

export async function generateRecipes(filters: SearchFilters): Promise<GenerateResponse & { have_ingredient_ids?: string[] }> {
  const lang = i18n.resolvedLanguage === 'en' ? 'en' : 'el'
  const res = await callFunction<GenerateResponse & { have_ingredient_ids?: string[] }>('generate-recipes', { lang, filters: filters as unknown as Record<string, unknown> })
  return { ...res, recipes: res.recipes.map(sortParts) }
}

export async function fetchRecipe(id: string): Promise<RecipeFull | null> {
  const { data, error } = await supabase.from('recipes').select(FULL_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const [r] = await localise([sortParts(data as RecipeFull)])
  return r
}

export function useRecipe(id: string | undefined) {
  return useQuery({
    queryKey: ['recipe', id, currentLang()],
    queryFn: () => fetchRecipe(id!),
    enabled: Boolean(id),
    // On a language switch, keep showing this recipe while its translation loads.
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })
}

export async function fetchRecipes(ids: string[]): Promise<RecipeFull[]> {
  if (!ids.length) return []
  const { data, error } = await supabase.from('recipes').select(FULL_SELECT).in('id', ids)
  if (error) throw error
  return localise((data as RecipeFull[]).map(sortParts))
}

// Hero images are drawn in the background after generation. Poll their URLs until all are there (max ~90 s).
// Asks the server to redraw hero pictures that are still missing (say, after the free image quota ran out).
// Once per recipe per session: the server also keeps a cooldown, this just avoids pointless calls.
const askedForImage = new Set<string>()
export function retryHeroImages(ids: string[]) {
  const fresh = [...new Set(ids)].filter((id) => !askedForImage.has(id)).slice(0, 36)
  fresh.forEach((id) => askedForImage.add(id))
  // The server takes 6 per call (its CPU budget), so a month plan goes out as a few small requests.
  for (let i = 0; i < fresh.length; i += 6) callFunction('step-image', { recipe_ids: fresh.slice(i, i + 6) }).catch(() => {})
}

export function useHeroImages(ids: string[]) {
  return useQuery({
    queryKey: ['hero-images', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from('recipes').select('id,image_url').in('id', ids)
      retryHeroImages((data ?? []).filter((r) => !r.image_url).map((r) => r.id as string))
      return Object.fromEntries((data ?? []).map((r) => [r.id, r.image_url as string | null]))
    },
    refetchInterval: (q) => {
      const d = q.state.data
      if (d && Object.values(d).every(Boolean)) return false
      return q.state.dataUpdateCount > 18 ? false : 5000
    },
  })
}

export async function latestStorePrices(ingredientIds: string[]): Promise<StorePrice[]> {
  const ids = [...new Set(ingredientIds.filter(Boolean))]
  if (!ids.length) return []
  const { data, error } = await supabase
    .from('latest_prices')
    .select('ingredient_id,store,price,unit,captured_on')
    .in('ingredient_id', ids)
    .eq('source', 'posokanei')
  if (error) throw error
  return (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as StorePrice[]
}

export function useStorePrices(ingredientIds: string[]) {
  return useQuery({ queryKey: ['store-prices', [...new Set(ingredientIds)].sort()], queryFn: () => latestStorePrices(ingredientIds), enabled: ingredientIds.length > 0, staleTime: 10 * 60_000 })
}

export async function stepImage(stepId: string) {
  return callFunction<{ status: 'ready' | 'pending' | 'failed'; image_url?: string }>('step-image', { step_id: stepId })
}

export function useVideo(recipeId: string | undefined) {
  return useQuery({
    queryKey: ['video', recipeId],
    enabled: Boolean(recipeId),
    staleTime: Infinity,
    queryFn: () => callFunction<{ video_id: string | null; video_title: string | null }>('recipe-video', { recipe_id: recipeId }),
  })
}

export function useDemoRecipes() {
  const lang = i18n.resolvedLanguage === 'en' ? 'en' : 'el'
  return useQuery({
    queryKey: ['demo', lang],
    queryFn: async () => {
      const { data } = await supabase.from('recipes').select(FULL_SELECT).eq('is_demo', true).eq('lang', lang).order('created_at', { ascending: false }).limit(6)
      return ((data ?? []) as RecipeFull[]).map(sortParts)
    },
  })
}
