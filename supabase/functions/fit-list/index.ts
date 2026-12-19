// Shopping list over budget? The AI proposes swaps, smaller amounts or drops.
// Every saving is re-priced here from the catalogue: the AI never sets a price we show as real.
import { geminiJSON } from '../_shared/gemini.ts'
import { callerUser, HttpError, json, serve } from '../_shared/http.ts'
import { useAiRequest } from '../_shared/limits.ts'
import { catalogueForPrompt, findIngredient, loadCatalogue, r2, toCanonical, unitPrice } from '../_shared/pricing.ts'

interface Item {
  key: string
  name: string
  quantity: number
  unit: string
  est_price: number
  category?: string
  ingredient_id?: string | null
}

interface AiSuggestion {
  item_key: string
  type: 'substitute' | 'reduce' | 'drop'
  new_name?: string
  new_catalogue_key?: string
  new_quantity?: number
  new_unit?: string
  new_grams?: number
  est_new_price?: number
  reason: string
}

const schema = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          item_key: { type: 'string' },
          type: { type: 'string', enum: ['substitute', 'reduce', 'drop'] },
          new_name: { type: 'string' },
          new_catalogue_key: { type: 'string' },
          new_quantity: { type: 'number' },
          new_unit: { type: 'string' },
          new_grams: { type: 'number' },
          est_new_price: { type: 'number' },
          reason: { type: 'string' },
        },
        required: ['item_key', 'type', 'reason'],
      },
    },
  },
  required: ['suggestions'],
}

serve(async (req) => {
  const body = await req.json().catch(() => ({}))
  const lang = body.lang === 'en' ? 'en' : 'el'
  const budget = Number(body.budget)
  if (!(budget > 0 && budget <= 5000)) throw new HttpError('invalid_budget')
  const items: Item[] = (Array.isArray(body.items) ? body.items : [])
    .slice(0, 80)
    .map((i: Record<string, unknown>) => ({
      key: String(i.key ?? '').slice(0, 80),
      name: String(i.name ?? '').slice(0, 80),
      quantity: Number(i.quantity) || 0,
      unit: String(i.unit ?? '').slice(0, 12),
      est_price: Number(i.est_price) || 0,
      category: String(i.category ?? 'other'),
      ingredient_id: typeof i.ingredient_id === 'string' ? i.ingredient_id : null,
    }))
    .filter((i: Item) => i.key && i.name)
  if (!items.length) throw new HttpError('empty_list')
  const total = r2(items.reduce((s, i) => s + i.est_price, 0))
  if (total <= budget) return json({ total, suggestions: [], min_total: total, fits: true })

  const user = await callerUser(req)
  await useAiRequest(req, user, 'fit_list')
  const cat = await loadCatalogue()

  const language = lang === 'el' ? 'Greek' : 'English'
  const out = await geminiJSON<{ suggestions: AiSuggestion[] }>({
    system: [
      `You help a home cook in Greece bring a supermarket shopping list under budget. Write every new_name and reason in ${language}.`,
      'Suggestion types:',
      '- substitute: a DIFFERENT, cheaper ingredient that does the same job in the dish (e.g. chicken thighs for breast, frozen shrimp for fresh, regular cheese for an aged one). Give new_name, new_quantity, new_unit, new_grams (gram or ml equivalent of the whole amount), and new_catalogue_key when it is in the catalogue below. Also give est_new_price in euros as a fallback.',
      '- reduce: the same ingredient, less of it, when the recipe still works. Give new_quantity in the SAME unit as the item.',
      '- drop: leave it out, only for garnish, optional or easily skipped items.',
      'Rules: 3 to 8 suggestions, biggest savings first. Never touch salt, water or tiny amounts. Keep the meals cookable and nutritious. reason is one short sentence.',
      `Catalogue (key: name, unit): ${catalogueForPrompt(cat)}`,
    ].join('\n'),
    // Short ids in the prompt: the client keys contain separators the model mangles.
    prompt: `Budget: ${budget} €. Current total: ${total} €. Items (item_key | name | quantity unit | price €):\n` +
      items.map((i, n) => `i${n + 1} | ${i.name} | ${i.quantity} ${i.unit} | ${i.est_price}`).join('\n'),
    schema,
    temperature: 0.4,
    // 8 suggestions fit in well under 2k tokens; a cap makes a looping model fail over fast.
    maxTokens: 2500,
  })

  const byKey = new Map(items.map((i, n) => [`i${n + 1}`, i]))
  const suggestions = []
  const dropped: string[] = []
  for (const s of out.suggestions ?? []) {
    const item = byKey.get(String(s.item_key).trim().toLowerCase())
    if (!item) {
      dropped.push(`unknown key ${s.item_key}`)
      continue
    }
    let new_price = 0
    let new_source: 'posokanei' | 'ai_estimate' = 'ai_estimate'
    let new_ingredient_id: string | null = null
    let new_quantity_canonical: number | null = null
    let new_quantity = s.new_quantity ?? 0
    let new_unit = s.new_unit || item.unit
    let new_name = s.new_name || item.name

    if (s.type === 'drop') {
      new_quantity = 0
      new_name = item.name
    } else if (s.type === 'reduce') {
      const ratio = Math.min(Math.max((s.new_quantity ?? 0) / (item.quantity || 1), 0.2), 0.95)
      new_quantity = Math.round(item.quantity * ratio * 10) / 10
      new_unit = item.unit
      new_name = item.name
      new_price = item.est_price * ratio
    } else {
      const ing = findIngredient(cat, s.new_catalogue_key, s.new_name)
      const up = ing ? unitPrice(cat, ing.id) : null
      const canon = ing && s.new_quantity ? toCanonical(ing, s.new_quantity, new_unit, s.new_grams ?? null) : null
      if (ing && ing.id === item.ingredient_id) {
        // Same ingredient, so this is really a smaller amount.
        if (canon == null || !up) continue
        s.type = 'reduce'
        new_name = item.name
        new_price = up.price * canon
        new_source = up.source
        new_ingredient_id = ing.id
        new_quantity_canonical = canon
      } else if (ing && up && canon != null) {
        new_price = up.price * canon
        new_source = up.source
        new_ingredient_id = ing.id
        new_quantity_canonical = canon
      } else if (s.est_new_price != null && s.est_new_price >= 0) {
        new_price = s.est_new_price
      } else {
        dropped.push(`unpriced ${s.new_name}`)
        continue
      }
    }
    const saves = r2(item.est_price - new_price)
    if (saves < 0.05) {
      dropped.push(`no saving ${s.type} ${s.new_name ?? item.name} (${saves})`)
      continue
    }
    suggestions.push({
      id: crypto.randomUUID(),
      item_key: item.key,
      type: s.type,
      old_name: item.name,
      new_name,
      new_quantity,
      new_unit,
      new_price: r2(new_price),
      new_source,
      new_ingredient_id,
      new_quantity_canonical,
      saves,
      reason: String(s.reason ?? '').slice(0, 200),
    })
  }
  suggestions.sort((a, b) => b.saves - a.saves)
  console.log(`fit-list: ${out.suggestions?.length ?? 0} from AI, ${suggestions.length} kept`, dropped.join('; '))

  // Best case: the biggest saving per item, all accepted.
  const best = new Map<string, number>()
  for (const s of suggestions) best.set(s.item_key, Math.max(best.get(s.item_key) ?? 0, s.saves))
  const min_total = r2(total - [...best.values()].reduce((a, b) => a + b, 0))
  return json({ total, suggestions, min_total, fits: min_total <= budget })
})
