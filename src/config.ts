// Single source for the product name. Change it here and everywhere follows.
export const APP_NAME = 'Nostimo'
// The name as the wordmark writes it: browser tab, home screen, link previews.
export const APP_TITLE = 'nóstimo'
// Shown on the privacy page. Empty = the contact line is hidden.
export const CONTACT_EMAIL = ''

export const DEFAULT_LANG = 'el' as const
export const LANGS = ['el', 'en'] as const
export type Lang = (typeof LANGS)[number]

export const GUEST_AI_LIMIT_PER_DAY = 3

// DRAFT for the team (2026-12-25): which price leads on the recipe page.
// 'typical'  = today's big number (median across chains), with the cheapest chain shown under it.
// 'cheapest' = the cheapest chain's total big, with the typical total under it.
// On the dev server, ?price=typical or ?price=cheapest overrides this. Delete the losing branch once picked.
export const PRICE_HEADLINE: 'typical' | 'cheapest' = 'typical'

export const COST_TIERS = ['low', 'medium', 'high'] as const
export type CostTier = (typeof COST_TIERS)[number]

export const OCCASIONS = [
  'everyday',
  'date_night',
  'family_dinner',
  'party',
  'student',
  'festive',
  'quick_lunch',
] as const
export type Occasion = (typeof OCCASIONS)[number]

export const DIETS = ['vegetarian', 'vegan', 'nistisimo', 'gluten_free', 'lactose_free'] as const
export type Diet = (typeof DIETS)[number]

export const CUISINES = ['greek', 'italian', 'asian', 'mexican', 'middle_eastern', 'other'] as const
export type Cuisine = (typeof CUISINES)[number]

export const SORTS = ['cheapest', 'fastest', 'best_rated', 'newest'] as const
export type Sort = (typeof SORTS)[number]

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack', 'snack2'] as const
export type MealSlot = (typeof MEAL_SLOTS)[number]

// Supermarket categories used to group shopping lists.
export const CATEGORIES = [
  'produce',
  'meat_fish',
  'dairy_eggs',
  'bakery',
  'pantry',
  'spices',
  'frozen',
  'drinks',
  'other',
] as const
export type Category = (typeof CATEGORIES)[number]

// Chains we compare. Keys match the PosoKanei seed and the price_snapshots.store column.
export const STORES = [
  { key: 'sklavenitis', name: 'Σκλαβενίτης', name_en: 'Sklavenitis' },
  { key: 'ab', name: 'ΑΒ Βασιλόπουλος', name_en: 'AB Vassilopoulos' },
  { key: 'masoutis', name: 'Μασούτης', name_en: 'Masoutis' },
  { key: 'lidl', name: 'Lidl', name_en: 'Lidl' },
  { key: 'mymarket', name: 'My Market', name_en: 'My Market' },
  { key: 'kritikos', name: 'Κρητικός', name_en: 'Kritikos' },
  { key: 'galaxias', name: 'Γαλαξίας', name_en: 'Galaxias' },
  { key: 'chalkiadakis', name: 'Χαλκιαδάκης', name_en: 'Chalkiadakis' },
  { key: 'synka', name: 'ΣΥΝ.ΚΑ', name_en: 'SYN.KA' },
  { key: 'marketin', name: 'Market In', name_en: 'Market In' },
  { key: 'bazaar', name: 'Bazaar', name_en: 'Bazaar' },
] as const
export type StoreKey = (typeof STORES)[number]['key']
