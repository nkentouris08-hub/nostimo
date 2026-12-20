import { decodeBase64 } from 'jsr:@std/encoding@1/base64'
import { admin } from './http.ts'

// IMAGE_PROVIDER=cloudflare (free FLUX schnell, default for the live app) or kie (paid, Nikolas's credits).
const PROVIDER = (Deno.env.get('IMAGE_PROVIDER') ?? 'cloudflare').toLowerCase()
const BUCKET = 'recipe-images'
const STYLE =
  'Warm natural light, overhead or 45 degree angle, home kitchen in Greece, rustic ceramic and wood, appetising, realistic food photography, no text, no hands with extra fingers, no logos.'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function cloudflare(prompt: string): Promise<{ bytes: Uint8Array; type: string }> {
  const acc = Deno.env.get('CLOUDFLARE_ACCOUNT_ID'), token = Deno.env.get('CLOUDFLARE_API_TOKEN')
  if (!acc || !token) throw new Error('cloudflare credentials missing')
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    // flux-1-schnell takes no width/height: it always returns a square image.
    body: JSON.stringify({ prompt, steps: 6 }),
  })
  if (!res.ok) throw new Error(`cloudflare ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const j = await res.json()
  const b64 = j?.result?.image
  if (!b64) throw new Error('cloudflare: no image')
  // decodeBase64, not atob + charCodeAt: the slow way eats the function's CPU budget after a dozen pictures.
  return { bytes: decodeBase64(b64), type: 'image/jpeg' }
}

async function kie(prompt: string, aspect: string): Promise<{ bytes: Uint8Array; type: string }> {
  const key = Deno.env.get('KIE_AI_API_KEY')
  if (!key) throw new Error('kie key missing')
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }
  const c = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
    method: 'POST',
    headers: H,
    body: JSON.stringify({ model: 'seedream/5-pro-text-to-image', input: { prompt, aspect_ratio: aspect, quality: 'basic', output_format: 'png', nsfw_checker: false } }),
  }).then((r) => r.json())
  const id = c?.data?.taskId
  if (!id) throw new Error(`kie createTask: ${JSON.stringify(c).slice(0, 200)}`)
  for (let i = 0; i < 40; i++) {
    await sleep(3000)
    const d = (await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${id}`, { headers: H }).then((r) => r.json()))?.data ?? {}
    const state = d.state || d.status
    if (state === 'success') {
      let out = d.resultJson
      if (typeof out === 'string') out = JSON.parse(out)
      const url = (out?.resultUrls ?? out?.result_urls ?? [])[0]
      const img = await fetch(url)
      return { bytes: new Uint8Array(await img.arrayBuffer()), type: img.headers.get('content-type') ?? 'image/png' }
    }
    if (state === 'fail' || state === 'failed') throw new Error('kie task failed')
  }
  throw new Error('kie timeout')
}

/** Generates an image and uploads it. Returns the public URL. */
export async function makeImage(prompt: string, path: string, shape: 'wide' | 'square' = 'wide'): Promise<string> {
  const full = `${prompt}. ${STYLE}`
  const img = PROVIDER === 'kie'
    ? await kie(full, shape === 'wide' ? '4:3' : '1:1')
    : await cloudflare(full)
  const ext = img.type.includes('png') ? 'png' : 'jpg'
  const file = `${path}.${ext}`
  const { error } = await admin.storage.from(BUCKET).upload(file, img.bytes, { contentType: img.type, upsert: true, cacheControl: '31536000' })
  if (error) throw new Error(`upload: ${error.message}`)
  return admin.storage.from(BUCKET).getPublicUrl(file).data.publicUrl
}

/** Hero image for a recipe, generated once. Safe to call concurrently: only the claimer generates. */
export async function ensureRecipeImage(recipeId: string) {
  const stale = new Date(Date.now() - 2 * 60_000).toISOString()
  const { data: claimed } = await admin
    .from('recipes')
    .update({ image_claimed_at: new Date().toISOString() })
    .eq('id', recipeId)
    .is('image_url', null)
    .or(`image_claimed_at.is.null,image_claimed_at.lt.${stale}`)
    .select('id,image_prompt,title')
  const r = claimed?.[0]
  if (!r) return
  try {
    const url = await makeImage(r.image_prompt || r.title, `recipes/${recipeId}`, 'wide')
    await admin.from('recipes').update({ image_url: url }).eq('id', recipeId)
  } catch (e) {
    console.error('hero image', recipeId, (e as Error).message)
    // Keep the claim fresh: it doubles as a 2 minute cooldown, so page loads can't hammer a failing provider.
    await admin.from('recipes').update({ image_claimed_at: new Date().toISOString() }).eq('id', recipeId)
  }
}

/** One cook-mode step image, generated once and cached in recipe_steps.image_url. */
export async function ensureStepImage(stepId: string): Promise<{ status: 'ready' | 'pending' | 'failed'; image_url?: string }> {
  const { data: step } = await admin.from('recipe_steps').select('id,recipe_id,position,text,image_url,image_prompt,image_failed').eq('id', stepId).single()
  if (!step) return { status: 'failed' }
  if (step.image_url) return { status: 'ready', image_url: step.image_url }
  if (step.image_failed) return { status: 'failed' }
  const stale = new Date(Date.now() - 2 * 60_000).toISOString()
  const { data: claimed } = await admin
    .from('recipe_steps')
    .update({ image_claimed_at: new Date().toISOString() })
    .eq('id', stepId)
    .is('image_url', null)
    .or(`image_claimed_at.is.null,image_claimed_at.lt.${stale}`)
    .select('id')
  if (!claimed?.length) return { status: 'pending' }
  try {
    const prompt = step.image_prompt || step.text
    const url = await makeImage(`Cooking step: ${prompt}`, `steps/${step.recipe_id}/${step.position}`, 'wide')
    await admin.from('recipe_steps').update({ image_url: url }).eq('id', stepId)
    return { status: 'ready', image_url: url }
  } catch (e) {
    console.error('step image', stepId, (e as Error).message)
    // Release the claim so a later visit can retry (e.g. after the daily free quota resets).
    await admin.from('recipe_steps').update({ image_claimed_at: null }).eq('id', stepId)
    return { status: 'failed' }
  }
}
