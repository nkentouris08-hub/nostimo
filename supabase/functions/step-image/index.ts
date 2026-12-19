// Lazy cook-mode pictures: called per step when someone opens cook mode. Generated once, cached forever.
// Also retries a missing hero image for the recipe.
import { admin, fail, json, serve } from '../_shared/http.ts'
import { ensureRecipeImage, ensureStepImage } from '../_shared/images.ts'

serve(async (req) => {
  const { step_id, recipe_id } = await req.json().catch(() => ({}))
  if (recipe_id && !step_id) {
    const { data } = await admin.from('recipes').select('id,image_url').eq('id', recipe_id).maybeSingle()
    if (!data) return fail('not_found', 404)
    if (!data.image_url) await ensureRecipeImage(recipe_id)
    const { data: after } = await admin.from('recipes').select('image_url').eq('id', recipe_id).single()
    return json({ status: after?.image_url ? 'ready' : 'pending', image_url: after?.image_url ?? null })
  }
  if (typeof step_id !== 'string') return fail('step_id required')
  return json(await ensureStepImage(step_id))
})
