// Three recipes (low / medium / high cost) for one request, in one AI call.
// Cached by the normalised filter set, so repeat searches are free and instant.
import { geminiJSON } from '../_shared/gemini.ts'
import { admin, callerUser, fail, HttpError, json, serve, sha256 } from '../_shared/http.ts'
import { ensureRecipeImage } from '../_shared/images.ts'
import { useAiRequest } from '../_shared/limits.ts'
import { findIngredient, loadCatalogue, norm } from '../_shared/pricing.ts'
import { type AiRecipe, type Filters, type Lang, loadGroup, recipeSchema, searchPrompt, spreadProblems, storeRecipe, systemPrompt, tierRepairPrompt } from '../_shared/recipes.ts'

const OCCASIONS = ['everyday', 'date_night', 'family_dinner', 'party', 'student', 'festive', 'quick_lunch']
const DIETS = ['vegetarian', 'vegan', 'nistisimo', 'gluten_free', 'lactose_free']
const CUISINES = ['greek', 'italian', 'asian', 'mexican', 'middle_eastern', 'other']

const words = (a: unknown, max = 12) =>
  (Array.isArray(a) ? a : [])
    .map((x) => String(x).trim().toLowerCase().slice(0, 40))
    .filter(Boolean)
    .slice(0, max)
    .sort()

function normalise(body: Record<string, unknown>): Filters {
  const f = (body.filters ?? body) as Record<string, unknown>
  const mode = f.mode === 'have' ? 'have' : 'search'
  const budget = Math.round(Number(f.budget) * 2) / 2
  const people = Math.round(Number(f.people))
  if (mode === 'search' && !(budget >= 3 && budget <= 500)) throw new HttpError('invalid_budget')
  if (!(people >= 1 && people <= 20)) throw new HttpError('invalid_people')
  const occasion = OCCASIONS.includes(String(f.occasion)) ? String(f.occasion) : 'everyday'
  const max = Number(f.max_minutes)
  return {
    mode,
    budget: mode === 'have' && !(budget >= 3) ? 15 * people : budget,
    people,
    occasion,
    diets: words(f.diets).filter((d) => DIETS.includes(d)),
    exclusions: words(f.exclusions),
    max_minutes: max >= 10 && max <= 240 ? Math.round(max) : null,
    cuisine: CUISINES.includes(String(f.cuisine)) ? String(f.cuisine) : null,
    have: words(f.have, 25),
    dish: mode === 'search' ? dishName(f.dish) : null,
  }
}

// Free text from the user: one line, no quotes or brackets, short. Lowercased so the cache key is stable.
function dishName(v: unknown) {
  const s = String(v ?? '')
    .replace(/[\u0000-\u001f"'`<>{}\[\]\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 60)
  return s.length >= 2 ? s : null
}

async function costsOf(ids: string[]) {
  const { data } = await admin.from('recipes').select('id,total_cost').in('id', ids)
  return (data ?? []).map((c) => ({ id: c.id as string, cost: Number(c.total_cost) })).sort((a, b) => a.cost - b.cost)
}

serve(async (req) => {
  const body = await req.json().catch(() => ({}))
  const lang: Lang = body.lang === 'en' ? 'en' : 'el'
  const filters = normalise(body)
  const key = await sha256(JSON.stringify({ v: 2, lang, ...filters }))

  const cat = await loadCatalogue()
  const haveIds = filters.have.map((h) => findIngredient(cat, null, h)?.id).filter(Boolean)

  // Cache hit: no AI request used, works for guests past their limit too.
  const { data: hit } = await admin.from('search_cache').select('generation_group_id').eq('key', key).maybeSingle()
  if (hit) {
    const recipes = await loadGroup(hit.generation_group_id)
    if (recipes.length === 3) return json({ generation_group_id: hit.generation_group_id, cached: true, recipes, have_ingredient_ids: haveIds })
  }

  const user = await callerUser(req)
  await useAiRequest(req, user, filters.mode === 'have' ? 'cook_with' : 'search')

  const system = systemPrompt(cat, lang)
  const out = await geminiJSON<{ recipes: AiRecipe[] }>({
    system,
    prompt: searchPrompt(filters),
    schema: { type: 'object', properties: { recipes: { type: 'array', items: recipeSchema } }, required: ['recipes'] },
    temperature: 0.9,
  })
  const ai = (out.recipes ?? []).filter((r) => r?.title && r.ingredients?.length && r.steps?.length).slice(0, 3)
  if (ai.length < 3) return fail('ai_incomplete', 502)

  const groupId = crypto.randomUUID()
  const ids: string[] = []
  for (const r of ai) {
    r.servings = filters.people
    ids.push(await storeRecipe(cat, r, { groupId, lang, occasion: filters.occasion, filters: { ...filters } }))
  }

  // The three prices must be far apart (a rule, not a hope): fix a tier that came out too close, once.
  let sorted = await costsOf(ids)
  if (filters.mode === 'search' && sorted.length === 3) {
    const [lo, me, hi] = sorted
    const costs = { low: lo.cost, medium: me.cost, high: hi.cost }
    const bad = spreadProblems(filters.budget, lo.cost, me.cost, hi.cost)
    if (bad.length) {
      await Promise.all(
        bad.map(async (tier) => {
          try {
            const fix = await geminiJSON<{ recipe: AiRecipe }>({
              system,
              prompt: tierRepairPrompt(filters, tier, costs),
              schema: { type: 'object', properties: { recipe: recipeSchema }, required: ['recipe'] },
              temperature: 0.8,
              maxTokens: 6000,
              deadline: 40_000,
            })
            const r = fix.recipe
            if (!r?.title || !r.ingredients?.length || !r.steps?.length) return
            r.servings = filters.people
            r.cost_tier = tier
            const newId = await storeRecipe(cat, r, { groupId, lang, occasion: filters.occasion, filters: { ...filters } })
            const [{ cost }] = await costsOf([newId])
            const old = tier === 'high' ? hi : me
            // Keep the replacement only if it actually widens the gap.
            const better = tier === 'high' ? cost > old.cost && cost <= filters.budget * 1.1 : cost >= 1.5 * lo.cost && cost > old.cost
            const drop = better ? old.id : newId
            console.log('spread candidate', tier, old.cost, '->', cost, better ? 'kept' : 'dropped')
            if (better) ids[ids.indexOf(old.id)] = newId
            await admin.from('recipes').delete().eq('id', drop)
          } catch (e) {
            console.error('spread repair', tier, (e as Error).message)
          }
        }),
      )
      sorted = await costsOf(ids)
      console.log('spread repair', JSON.stringify(costs), '->', JSON.stringify(sorted.map((s) => s.cost)))
    }
  }

  // Tiers follow the real computed cost, cheapest first, whatever the AI labelled them.
  await Promise.all(sorted.map((c, i) => admin.from('recipes').update({ cost_tier: ['low', 'medium', 'high'][i] }).eq('id', c.id)))

  await admin.from('search_cache').upsert({ key, generation_group_id: groupId, filters: { lang, ...filters } })
  const recipes = await loadGroup(groupId)

  // Hero pictures are drawn after the response is sent; the results page picks them up.
  // @ts-ignore EdgeRuntime is provided by Supabase
  EdgeRuntime.waitUntil(Promise.all(ids.map(ensureRecipeImage)))

  return json({ generation_group_id: groupId, cached: false, recipes, have_ingredient_ids: haveIds, have_names: filters.have.map(norm) })
})
