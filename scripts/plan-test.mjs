// Signs up a throwaway user and generates a plan. Usage: node scripts/plan-test.mjs '<json body>'
// Delete the rls.plan user afterwards.
import { createClient } from '@supabase/supabase-js'
const URL = 'https://wnbewhdvasxyfrudajos.supabase.co', KEY = 'sb_publishable_NOMAsmdhhHJy6fCyvEEugQ_1xF7Weqx'
const sb = createClient(URL, KEY)
const { data, error } = await sb.auth.signUp({ email: `rls.plan.${Date.now()}@nostimo-test.dev`, password: 'test-password-123' })
if (error) throw error
const t0 = Date.now()
const res = await fetch(`${URL}/functions/v1/generate-plan`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' }, body: process.argv[2] })
console.log(res.status, ((Date.now() - t0) / 1000).toFixed(1) + 's', await res.text())
