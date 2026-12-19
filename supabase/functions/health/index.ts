// Ops check: which secrets exist (names only, never values), which Gemini models the key can use,
// and optionally {"probe": true} to time a tiny JSON call on each fallback model.
import { geminiJSON, listModels, MODELS } from '../_shared/gemini.ts'
import { json, serve } from '../_shared/http.ts'

serve(async (req) => {
  const body = await req.json().catch(() => ({}))
  const names = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'YOUTUBE_API_KEY', 'IMAGE_PROVIDER', 'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'KIE_AI_API_KEY', 'IP_HASH_SALT']
  const secrets = Object.fromEntries(names.map((n) => [n, Boolean(Deno.env.get(n))]))
  const out: Record<string, unknown> = { ok: true, secrets, chain: MODELS, image_provider: Deno.env.get('IMAGE_PROVIDER') ?? null }
  if (body.probe) {
    const probe: Record<string, string> = {}
    for (const m of MODELS) {
      const t0 = Date.now()
      try {
        await geminiJSON({ system: 'Reply in JSON.', prompt: 'Give one Greek dish name.', schema: { type: 'object', properties: { dish: { type: 'string' } }, required: ['dish'] }, models: [m], deadline: 25_000 })
        probe[m] = `ok ${Date.now() - t0}ms`
      } catch (e) {
        probe[m] = `fail ${Date.now() - t0}ms ${(e as Error).message.slice(0, 120)}`
      }
    }
    out.probe = probe
  } else {
    out.models = (await listModels().catch(() => [])).filter((m) => /flash|pro|gemma/i.test(m))
  }
  return json(out)
})
