import { HttpError } from './http.ts'

const KEY = Deno.env.get('GEMINI_API_KEY') ?? ''
const API = 'https://generativelanguage.googleapis.com/v1beta'

// Tried in order. Free-tier models sometimes answer 503 "high demand", and each has its own daily quota.
export const MODELS = [
  Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
].filter((m, i, a) => a.indexOf(m) === i)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Keep "thinking" minimal: recipes don't need it and it multiplies latency.
function thinking(model: string) {
  if (/2\.5/.test(model)) return { thinkingBudget: 0 }
  return { thinkingLevel: 'minimal' }
}

export interface GeminiOpts {
  system: string
  prompt: string
  schema: Record<string, unknown>
  temperature?: number
  maxTokens?: number
  // whole call budget in ms (edge functions die at 150 s)
  deadline?: number
  models?: string[]
}

/**
 * Calls Gemini with a JSON response schema and returns the parsed object.
 * Each attempt has a timeout; on overload, quota or timeout it moves to the next model.
 */
export async function geminiJSON<T>(opts: GeminiOpts): Promise<T> {
  if (!KEY) throw new HttpError('GEMINI_API_KEY is not set', 500)
  const end = Date.now() + (opts.deadline ?? 110_000)
  let lastErr = ''
  for (const model of opts.models ?? MODELS) {
    let withThinking = true
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = end - Date.now()
      if (left < 8_000) throw new HttpError(`ai_timeout: ${lastErr}`, 503)
      const body = {
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: 'user', parts: [{ text: opts.prompt }] }],
        generationConfig: {
          temperature: opts.temperature ?? 0.8,
          maxOutputTokens: opts.maxTokens ?? 12000,
          responseMimeType: 'application/json',
          responseSchema: opts.schema,
          ...(withThinking ? { thinkingConfig: thinking(model) } : {}),
        },
      }
      const t0 = Date.now()
      let res: Response
      try {
        res = await fetch(`${API}/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(Math.min(left - 3_000, 75_000)),
        })
      } catch (e) {
        lastErr = `${model} timeout/network after ${Date.now() - t0}ms: ${(e as Error).message}`
        console.warn(lastErr)
        break
      }
      if (res.ok) {
        const j = await res.json()
        const text: string = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
        console.log(`gemini ${model} ok in ${Date.now() - t0}ms, ${j?.usageMetadata?.candidatesTokenCount ?? '?'} out tokens`)
        try {
          return JSON.parse(text) as T
        } catch {
          lastErr = `${model} returned unparseable JSON (finish: ${j?.candidates?.[0]?.finishReason})`
          console.warn(lastErr)
          continue
        }
      }
      const errText = (await res.text()).slice(0, 300)
      lastErr = `${model} ${res.status}: ${errText}`
      console.warn(lastErr)
      if (res.status === 400 && withThinking && /thinking/i.test(errText)) {
        withThinking = false // this model doesn't accept that thinking setting; retry without it
        continue
      }
      if (res.status === 503 && attempt === 0) {
        await sleep(1500)
        continue
      }
      break // 404 unknown model, 429 quota, repeated 503: next model
    }
  }
  throw new HttpError(`ai_unavailable: ${lastErr}`, 503)
}

export async function listModels(): Promise<string[]> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } })
  const j = await res.json()
  return (j.models ?? [])
    .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m: { name: string }) => m.name.replace('models/', ''))
}
