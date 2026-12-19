// Diet plan for a week or a month. The AI writes a pool of recipes (in parallel batches);
// the server lays the days out from that pool, keeping each day under the calorie cap.
// Recipes repeat across days on purpose: less cost, less waste, realistic batch cooking.
import { geminiJSON } from '../_shared/gemini.ts'
import { admin, callerUser, fail, HttpError, json, serve } from '../_shared/http.ts'
import { ensureRecipeImage } from '../_shared/images.ts'
import { useAiRequest } from '../_shared/limits.ts'
import { loadCatalogue } from '../_shared/pricing.ts'
import { type AiRecipe, type Lang, recipeSchema, storeRecipe, systemPrompt } from '../_shared/recipes.ts'

type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'snack2'
type Pool = 'breakfast' | 'main' | 'snack'

const SLOTS: Record<number, Slot[]> = {
  1: ['dinner'],
  2: ['lunch', 'dinner'],
  3: ['breakfast', 'lunch', 'dinner'],
  4: ['breakfast', 'lunch', 'dinner', 'snack'],
  5: ['breakfast', 'lunch', 'dinner', 'snack', 'snack2'],
}
const POOL_OF: Record<Slot, Pool> = { breakfast: 'breakfast', lunch: 'main', dinner: 'main', snack: 'snack', snack2: 'snack' }
// Share of the daily calories each slot should carry, before normalising to the slots in use.
const SHARE: Record<Slot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1, snack2: 0.1 }
const DIETS = ['vegetarian', 'vegan', 'nistisimo', 'gluten_free', 'lactose_free']
const RECIPE_SERVINGS = 2 // plan recipes are cooked for two portions; each plan entry eats one

const words = (a: unknown, max = 12) =>
  (Array.isArray(a) ? a : []).map((x) => String(x).trim().toLowerCase().slice(0, 40)).filter(Boolean).slice(0, max)

serve(async (req) => {
  const user = await callerUser(req)
  if (!user) return fail('login_required', 401)
  const b = await req.json().catch(() => ({}))
  const lang: Lang = b.lang === 'en' ? 'en' : 'el'
  const period = b.period === 'monthly' ? 'monthly' : 'weekly'
  const days = period === 'monthly' ? 30 : 7
  const meals = Math.round(Number(b.meals_per_day))
  if (!(meals >= 1 && meals <= 5)) throw new HttpError('invalid_meals')
  const cap = Math.round(Number(b.max_kcal_per_day))
  if (!(cap >= 800 && cap <= 6000)) throw new HttpError('invalid_kcal')
  const budget = Number(b.budget) > 0 ? Math.min(Number(b.budget), 10000) : null
  const diets = words(b.diets).filter((d) => DIETS.includes(d))
  const exclusions = words(b.exclusions)
  const inMind = String(b.in_mind ?? '').slice(0, 200)
  const start = /^\d{4}-\d{2}-\d{2}$/.test(String(b.start_date)) ? String(b.start_date) : new Date().toISOString().slice(0, 10)

  await useAiRequest(req, user, 'plan')
  const cat = await loadCatalogue()

  const slots = SLOTS[meals]
  const shareSum = slots.reduce((s, x) => s + SHARE[x], 0)
  // Aim a little under the cap so normal variation still fits.
  const target = (s: Slot) => Math.round((cap * 0.92 * SHARE[s]) / shareSum / 10) * 10
  const pools = [...new Set(slots.map((s) => POOL_OF[s]))]
  const size: Record<Pool, number> = period === 'weekly'
    ? { main: slots.includes('lunch') && slots.includes('dinner') ? 6 : 4, breakfast: 3, snack: 3 }
    : { main: 10, breakfast: 5, snack: 4 }
  const kcalFor: Record<Pool, number> = {
    breakfast: target('breakfast'),
    main: Math.max(...slots.filter((s) => POOL_OF[s] === 'main').map(target)),
    snack: target('snack'),
  }

  // Batches of up to 4 recipes, all in parallel.
  const jobs: { pool: Pool; n: number }[] = []
  for (const p of pools) for (let left = size[p]; left > 0; left -= 4) jobs.push({ pool: p, n: Math.min(4, left) })
  const kind: Record<Pool, string> = {
    breakfast: 'breakfasts (Greek-style or simple everyday breakfasts)',
    main: 'main meals for lunch or dinner',
    snack: 'light snacks (little or no cooking, 2 to 4 steps are fine)',
  }
  const common = [
    diets.length ? `- Diet (every recipe must comply): ${diets.join(', ')}.` : '',
    exclusions.length ? `- Must NOT contain: ${exclusions.join(', ')}.` : '',
    inMind ? `- The user would like: ${inMind}.` : '',
    budget ? `- Budget: about ${(budget / days).toFixed(2)} EUR per person per day for all meals together. Keep recipes affordable.` : '',
  ].filter(Boolean)
  const results = await Promise.allSettled(
    jobs.map((j, i) =>
      geminiJSON<{ recipes: AiRecipe[] }>({
        system: systemPrompt(cat, lang),
        prompt: [
          `Create ${j.n} different ${kind[j.pool]} for a ${period} diet plan (batch ${i + 1}). Each recipe makes ${RECIPE_SERVINGS} servings.`,
          `- About ${kcalFor[j.pool]} kcal per serving (stay within 15%).`,
          `- Varied: different main ingredients and cooking methods across the batch. Healthy, balanced home cooking.`,
          `- cost_tier: "low" for cheap staples, "medium" otherwise.`,
          ...common,
          `Return JSON: { "recipes": [...] }.`,
        ].join('\n'),
        schema: { type: 'object', properties: { recipes: { type: 'array', items: recipeSchema } }, required: ['recipes'] },
        temperature: 0.9,
        maxTokens: 9000,
        deadline: 100_000,
      }).then((o) => ({ pool: j.pool, recipes: (o.recipes ?? []).filter((r) => r?.title && r.ingredients?.length && r.steps?.length).slice(0, j.n) })),
    ),
  )

  const groupId = crypto.randomUUID()
  const pool: Record<Pool, { id: string; kcal: number; cost: number }[]> = { breakfast: [], main: [], snack: [] }
  for (const res of results) {
    if (res.status !== 'fulfilled') continue
    for (const r of res.value.recipes) {
      r.servings = RECIPE_SERVINGS
      const id = await storeRecipe(cat, r, { groupId, lang, occasion: 'everyday', filters: { plan: true, diets, exclusions } })
      pool[res.value.pool].push({ id, kcal: Number(r.nutrition?.kcal) || 0, cost: 0 })
    }
  }
  for (const p of pools) if (!pool[p].length) return fail('ai_incomplete', 502)

  const { data: costs } = await admin.from('recipes').select('id,cost_per_person').eq('generation_group_id', groupId)
  for (const p of pools) for (const r of pool[p]) r.cost = Number(costs?.find((c) => c.id === r.id)?.cost_per_person ?? 0)

  // Lay out the days: rotate through each pool, no repeat within a day, then fit under the cap
  // with the smallest swap that works, so variety survives.
  type R = (typeof pool)['main'][number]
  const entries: { day_index: number; meal_slot: Slot; recipe_id: string; servings: number }[] = []
  const turn: Record<Pool, number> = { breakfast: 0, main: 0, snack: 0 }
  let prev: string[] = []
  for (let d = 0; d < days; d++) {
    const day: { slot: Slot; r: R }[] = []
    for (const s of slots) {
      const list = pool[POOL_OF[s]]
      let pick = list[turn[POOL_OF[s]]++ % list.length]
      for (let k = 0; k < list.length && day.some((x) => x.r.id === pick.id); k++) pick = list[turn[POOL_OF[s]]++ % list.length]
      day.push({ slot: s, r: pick })
    }
    const kcal = () => day.reduce((a, x) => a + x.r.kcal, 0)
    for (let tries = 0; tries < 6 && kcal() > cap; tries++) {
      const over = kcal() - cap
      const swaps: { at: number; r: R; cut: number }[] = []
      day.forEach((x, at) => {
        for (const r of pool[POOL_OF[x.slot]]) {
          if (r.kcal >= x.r.kcal || day.some((y) => y.r.id === r.id)) continue
          swaps.push({ at, r, cut: x.r.kcal - r.kcal })
        }
      })
      if (!swaps.length) break
      const fits = swaps.filter((w) => w.cut >= over)
      // Smallest cut that fits, preferring dishes not eaten yesterday; else the biggest cut and go again.
      const best = fits.length
        ? fits.sort((a, b) => Number(prev.includes(a.r.id)) - Number(prev.includes(b.r.id)) || a.cut - b.cut)[0]
        : swaps.sort((a, b) => b.cut - a.cut)[0]
      day[best.at].r = best.r
    }
    prev = day.map((x) => x.r.id)
    for (const x of day) entries.push({ day_index: d, meal_slot: x.slot, recipe_id: x.r.id, servings: 1 })
  }

  const fmt = new Intl.DateTimeFormat(lang === 'el' ? 'el-GR' : 'en-IE', { day: 'numeric', month: 'numeric' }).format(new Date(start))
  const title = lang === 'el' ? `${period === 'weekly' ? 'Εβδομαδιαίο' : 'Μηνιαίο'} πρόγραμμα · ${fmt}` : `${period === 'weekly' ? 'Weekly' : 'Monthly'} plan · ${fmt}`
  const { data: plan, error } = await admin
    .from('meal_plans')
    .insert({ user_id: user.id, period, start_date: start, meals_per_day: meals, max_kcal_per_day: cap, budget, diet: diets, exclusions, in_mind: inMind || null, lang, title })
    .select('id')
    .single()
  if (error) throw error
  const { error: e2 } = await admin.from('meal_plan_entries').insert(entries.map((e) => ({ ...e, meal_plan_id: plan.id })))
  if (e2) throw e2

  // Pictures in the background, one at a time.
  const ids = pools.flatMap((p) => pool[p].map((r) => r.id))
  // @ts-ignore EdgeRuntime exists on Supabase
  EdgeRuntime.waitUntil((async () => { for (const id of ids) await ensureRecipeImage(id).catch(() => {}) })())

  return json({ plan_id: plan.id, recipes: ids.length, entries: entries.length })
})
