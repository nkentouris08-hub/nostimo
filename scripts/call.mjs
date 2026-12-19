// Calls a deployed edge function as a guest. Usage: node scripts/call.mjs <name> '<json body>' [--device id] [--max 3000]
const [name, body = '{}'] = process.argv.slice(2)
const arg = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d)
const URL = 'https://wnbewhdvasxyfrudajos.supabase.co/functions/v1/'
const KEY = 'sb_publishable_NOMAsmdhhHJy6fCyvEEugQ_1xF7Weqx'
const t0 = Date.now()
const res = await fetch(URL + name, {
  method: 'POST',
  headers: { apikey: KEY, 'Content-Type': 'application/json', 'x-device-id': arg('--device', 'cli-test'), ...(arg('--jwt') ? { Authorization: `Bearer ${arg('--jwt')}` } : {}) },
  body,
})
const text = await res.text()
console.log(`${res.status} in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
console.log(text.slice(0, Number(arg('--max', 3000))))
