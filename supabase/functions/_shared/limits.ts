import type { User } from 'npm:@supabase/supabase-js@2'
import { admin, HttpError, sha256 } from './http.ts'

export const GUEST_LIMIT = 3
// Logged-in users are "unlimited" in the spec; a high daily cap still protects the free AI quota from abuse.
export const USER_LIMIT = 40

function clientIp(req: Request) {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown'
}

// Start of "today" in Athens, as an ISO timestamp.
function startOfAthensDay() {
  const now = new Date()
  const athens = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Athens' }))
  const offsetMs = athens.getTime() - now.getTime()
  athens.setHours(0, 0, 0, 0)
  return new Date(athens.getTime() - offsetMs).toISOString()
}

/**
 * Checks the caller's daily AI allowance and records one request.
 * Guests are identified by device id OR hashed IP, so clearing localStorage alone doesn't reset the count.
 * Throws HttpError 429 when the limit is reached.
 */
export async function useAiRequest(req: Request, user: User | null, kind: string) {
  const since = startOfAthensDay()
  const deviceId = (req.headers.get('x-device-id') ?? '').slice(0, 64) || null
  const ipHash = (await sha256(clientIp(req) + (Deno.env.get('IP_HASH_SALT') ?? ''))).slice(0, 32)

  if (user) {
    const { count } = await admin.from('ai_requests').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since)
    if ((count ?? 0) >= USER_LIMIT) throw new HttpError('daily_limit', 429)
  } else {
    const or = deviceId ? `device_id.eq.${deviceId},ip_hash.eq.${ipHash}` : `ip_hash.eq.${ipHash}`
    const { count } = await admin.from('ai_requests').select('id', { count: 'exact', head: true }).is('user_id', null).or(or).gte('created_at', since)
    if ((count ?? 0) >= GUEST_LIMIT) throw new HttpError('guest_limit', 429)
  }
  await admin.from('ai_requests').insert({ user_id: user?.id ?? null, device_id: deviceId, ip_hash: ipHash, kind })
}
