import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export const fail = (message: string, status = 400) => json({ error: message }, status)

// Service-role client: bypasses RLS, only ever used server-side.
export const admin: SupabaseClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

// The caller's user, or null for guests. Verifies the JWT with Supabase Auth.
export async function callerUser(req: Request): Promise<User | null> {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.replace(/^Bearer\s+/i, '')
  if (!token || token.split('.').length !== 3) return null
  const { data } = await admin.auth.getUser(token)
  return data.user ?? null
}

// Wraps a handler with CORS preflight and a JSON error boundary.
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    try {
      return await handler(req)
    } catch (e) {
      const err = e as Error & { status?: number }
      console.error(err)
      return fail(err.message || 'internal error', err.status ?? 500)
    }
  })
}

export class HttpError extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

export async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
