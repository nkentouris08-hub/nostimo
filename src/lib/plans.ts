import { useQuery } from '@tanstack/react-query'
import type { MealSlot } from '@/config'
import { retryHeroImages } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { type AppLang, currentLang, localise, type Overlay } from '@/lib/translate'

export interface PlanRecipe {
  id: string
  title: string
  image_url: string | null
  kcal: number
  cost_per_person: number
  servings: number
  prep_min: number
  cook_min: number
  protein_g?: number | null
  carbs_g?: number | null
  fat_g?: number | null
  lang?: AppLang
  i18n?: Partial<Record<AppLang, Overlay>> | null
}

export interface PlanEntry {
  id: string
  day_index: number
  meal_slot: MealSlot
  servings: number
  recipe: PlanRecipe
}

export interface Plan {
  id: string
  title: string | null
  period: 'weekly' | 'monthly'
  start_date: string
  meals_per_day: number
  max_kcal_per_day: number
  budget: number | null
  diet: string[]
  created_at: string
  lang?: AppLang
  entries: PlanEntry[]
}

// Plan titles are written in the language the plan was made in; rebuild them for the other one.
export function planTitle(p: Pick<Plan, 'title' | 'period' | 'start_date' | 'lang'>, lang: AppLang = currentLang()) {
  if (p.title && (!p.lang || p.lang === lang)) return p.title
  const fmt = new Intl.DateTimeFormat(lang === 'el' ? 'el-GR' : 'en-IE', { day: 'numeric', month: 'numeric' }).format(new Date(p.start_date))
  return lang === 'el' ? `${p.period === 'weekly' ? 'Εβδομαδιαίο' : 'Μηνιαίο'} πρόγραμμα · ${fmt}` : `${p.period === 'weekly' ? 'Weekly' : 'Monthly'} plan · ${fmt}`
}

export const SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack', 'snack2']
// Recipes are pooled by kind: a lunch can swap with a dinner, a snack with a snack.
export const poolOf = (s: MealSlot) => (s === 'lunch' || s === 'dinner' ? 'main' : s === 'snack2' ? 'snack' : s)

export async function fetchPlan(id: string): Promise<Plan | null> {
  const { data, error } = await supabase
    .from('meal_plans')
    .select('id,title,lang,period,start_date,meals_per_day,max_kcal_per_day,budget,diet,created_at, meal_plan_entries(id,day_index,meal_slot,servings, recipes(id,lang,i18n,title,image_url,kcal,cost_per_person,servings,prep_min,cook_min,protein_g,carbs_g,fat_g))')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { meal_plan_entries, ...rest } = data as unknown as Omit<Plan, 'entries'> & { meal_plan_entries: (Omit<PlanEntry, 'recipe'> & { recipes: PlanRecipe })[] }
  // Recipe titles in the current language (each distinct recipe once).
  const unique = [...new Map(meal_plan_entries.map((e) => [e.recipes.id, e.recipes])).values()]
  const shown = new Map((await localise(unique)).map((r) => [r.id, r]))
  return {
    ...rest,
    budget: rest.budget != null ? Number(rest.budget) : null,
    entries: meal_plan_entries
      .map(({ recipes, ...e }) => ({ ...e, recipe: { ...(shown.get(recipes.id) ?? recipes), cost_per_person: Number(recipes.cost_per_person) } }))
      .sort((a, b) => a.day_index - b.day_index || SLOT_ORDER.indexOf(a.meal_slot) - SLOT_ORDER.indexOf(b.meal_slot)),
  }
}

export function usePlan(id: string | undefined) {
  return useQuery({
    queryKey: ['plan', id, currentLang()],
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
    queryFn: async () => {
      const plan = await fetchPlan(id!)
      if (plan) retryHeroImages(plan.entries.filter((e) => !e.recipe.image_url).map((e) => e.recipe.id))
      return plan
    },
    enabled: Boolean(id),
    // Fresh plans get their pictures drawn in the background: look again for about two minutes.
    refetchInterval: (q) => (q.state.data?.entries.some((e) => !e.recipe.image_url) && q.state.dataUpdateCount < 24 ? 5000 : false),
  })
}

export function useMyPlans(userId: string | undefined) {
  return useQuery({
    queryKey: ['plans', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from('meal_plans').select('id,title,lang,period,meals_per_day,max_kcal_per_day,start_date,created_at').order('created_at', { ascending: false })
      if (error) throw error
      return data as Pick<Plan, 'id' | 'title' | 'lang' | 'period' | 'meals_per_day' | 'max_kcal_per_day' | 'start_date' | 'created_at'>[]
    },
  })
}

export const dayDate = (start: string, i: number) => {
  const d = new Date(`${start}T12:00:00`)
  d.setDate(d.getDate() + i)
  return d
}

export const entryCost = (e: PlanEntry) => e.recipe.cost_per_person * e.servings
export const entryKcal = (e: PlanEntry) => e.recipe.kcal * e.servings
