// Lazy cook-mode pictures: called per step when someone opens cook mode. Generated once, cached forever.
// Also redraws missing hero images (e.g. after the free image quota ran out): { recipe_ids: [...] }.
import { admin, fail, json, serve } from '../_shared/http.ts'
import { ensureRecipeImage, ensureStepImage } from '../_shared/images.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Small batches: each picture costs CPU time and a worker has a fixed budget. The app sends chunks of this size.
const MAX_IDS = 6

// A few at a time, so one plan page doesn't fire two dozen provider calls at once.
async function drawAll(ids: string[], width = 4) {
  const queue = [...ids]
  await Promise.all(Array.from({ length: width }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) await ensureRecipeImage(id)
  }))
}

serve(async (req) => {
  const { step_id, recipe_id, recipe_ids } = await req.json().catch(() => ({}))

  if (!step_id && (recipe_id || Array.isArray(recipe_ids))) {
    const ids = [...new Set((Array.isArray(recipe_ids) ? recipe_ids : [recipe_id]).map(String).filter((x) => UUID.test(x)))].slice(0, MAX_IDS)
    if (!ids.length) return fail('recipe_ids required')
    const { data } = await admin.from('recipes').select('id').in('id', ids).is('image_url', null)
    const missing = (data ?? []).map((r) => r.id as string)
    // Drawn after the response; the page polls for image_url.
    // @ts-ignore EdgeRuntime is provided by Supabase
    if (missing.length) EdgeRuntime.waitUntil(drawAll(missing))
    return json({ status: 'pending', missing: missing.length })
  }

  if (typeof step_id !== 'string') return fail('step_id required')
  return json(await ensureStepImage(step_id))
})
