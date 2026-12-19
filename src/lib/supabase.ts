import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)

// A placeholder client keeps the UI renderable before the project exists; calls just fail with a toast.
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

// Guests are rate-limited per device by the edge functions. This id never leaves the browser except in that header.
export function deviceId(): string {
  const k = 'nostimo.device'
  let id = localStorage.getItem(k)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(k, id)
  }
  return id
}

export class AiLimitError extends Error {}

// Calls an edge function. Turns the guest-limit 429 into a typed error the UI can open the sign-up modal for.
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, {
    body,
    headers: { 'x-device-id': deviceId() },
  })
  if (error) {
    const ctx = (error as { context?: Response }).context
    if (ctx && ctx.status === 429) throw new AiLimitError('limit')
    let msg = error.message
    try {
      const j = ctx ? await ctx.json() : null
      if (j?.error) msg = j.error
    } catch {
      /* body was not JSON */
    }
    throw new Error(msg)
  }
  return data as T
}
