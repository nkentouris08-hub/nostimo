// Phase verification: RLS. Guests can read the catalogue but never write; users only see their own private rows.
// Usage: SB_URL=... SB_KEY=<anon/publishable> node scripts/rls-test.mjs
import { createClient } from '@supabase/supabase-js'

const url = process.env.SB_URL, key = process.env.SB_KEY
const mk = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)

const guest = mk()
// Guest: reads public tables
for (const t of ['ingredients', 'price_snapshots', 'recipes', 'recipe_ingredients', 'recipe_steps']) {
  const { error } = await guest.from(t).select('*').limit(1)
  check(`guest can read ${t}`, !error, error?.message)
}
// Guest: cannot write anything
const fakeId = '00000000-0000-0000-0000-000000000000'
for (const [t, row] of [
  ['ingredients', { key: 'x_test', name_el: 'x', name_en: 'x', unit: 'kg' }],
  ['recipes', { generation_group_id: fakeId, cost_tier: 'low', lang: 'el', title: 'x', servings: 1, total_cost: 1, cost_per_person: 1, kcal: 1, protein_g: 1, carbs_g: 1, fat_g: 1, fibre_g: 1 }],
  ['favorites', { user_id: fakeId, recipe_id: fakeId }],
  ['shopping_lists', { user_id: fakeId, title: 'x' }],
  ['meal_plans', { user_id: fakeId, period: 'weekly', meals_per_day: 3, max_kcal_per_day: 2000 }],
  ['ai_requests', { kind: 'x' }],
  ['search_cache', { key: 'x', generation_group_id: fakeId, filters: {} }],
]) {
  const { error } = await guest.from(t).insert(row)
  check(`guest cannot insert ${t}`, Boolean(error), error ? 'blocked' : 'INSERTED')
}
for (const t of ['ai_requests', 'search_cache', 'shopping_lists', 'favorites', 'meal_plans', 'profiles']) {
  const { data, error } = await guest.from(t).select('*').limit(5)
  check(`guest reads nothing from ${t}`, Boolean(error) || data.length === 0, error ? 'blocked' : `${data.length} rows`)
}

// Two users
const stamp = Date.now()
const A = mk(), B = mk()
const pw = 'rls-test-' + stamp
const ua = await A.auth.signUp({ email: `rls.a.${stamp}@nostimo-test.dev`, password: pw })
const ub = await B.auth.signUp({ email: `rls.b.${stamp}@nostimo-test.dev`, password: pw })
check('user A signs up with a session (no email confirmation)', Boolean(ua.data.session), ua.error?.message)
check('user B signs up with a session', Boolean(ub.data.session), ub.error?.message)
const aId = ua.data.user?.id, bId = ub.data.user?.id

const pa = await A.from('profiles').select('*').eq('id', aId).maybeSingle()
check('profile auto-created for A', Boolean(pa.data), pa.error?.message)
const pb = await B.from('profiles').select('*').eq('id', aId)
check("B cannot read A's profile", (pb.data ?? []).length === 0)

const list = await A.from('shopping_lists').insert({ user_id: aId, title: 'A list' }).select().single()
check('A can create own list', Boolean(list.data), list.error?.message)
const item = await A.from('shopping_list_items').insert({ list_id: list.data?.id, name: 'feta', quantity: 1, unit: 'kg' }).select().single()
check('A can add item to own list', Boolean(item.data), item.error?.message)

const bRead = await B.from('shopping_lists').select('*').eq('id', list.data?.id)
check("B cannot read A's list", (bRead.data ?? []).length === 0)
const bItems = await B.from('shopping_list_items').select('*').eq('list_id', list.data?.id)
check("B cannot read A's list items", (bItems.data ?? []).length === 0)
const bUpd = await B.from('shopping_lists').update({ title: 'hacked' }).eq('id', list.data?.id).select()
check("B cannot update A's list", (bUpd.data ?? []).length === 0)
const bDel = await B.from('shopping_lists').delete().eq('id', list.data?.id).select()
check("B cannot delete A's list", (bDel.data ?? []).length === 0)
const bAdd = await B.from('shopping_list_items').insert({ list_id: list.data?.id, name: 'x', quantity: 1, unit: 'kg' })
check("B cannot add items to A's list", Boolean(bAdd.error))
const bSpoof = await B.from('shopping_lists').insert({ user_id: aId, title: 'spoof' })
check('B cannot create a list as A', Boolean(bSpoof.error))
const bRecipe = await B.from('recipes').insert({ generation_group_id: fakeId, cost_tier: 'low', lang: 'el', title: 'x', servings: 1, total_cost: 1, cost_per_person: 1, kcal: 1, protein_g: 1, carbs_g: 1, fat_g: 1, fibre_g: 1 })
check('logged-in user cannot write recipes directly', Boolean(bRecipe.error))
const still = await A.from('shopping_lists').select('title').eq('id', list.data?.id).single()
check("A's list untouched", still.data?.title === 'A list', still.data?.title)

// Clean up A's data (users themselves are removed with SQL afterwards)
await A.from('shopping_lists').delete().eq('id', list.data?.id)
console.log(results.join('\n'))
console.log(`\n${results.filter((r) => r.startsWith('FAIL')).length} failed of ${results.length}`)
console.log(`test users: ${aId} ${bId}`)
