// Single source for the product name. Change it here and everywhere follows.
export const APP_NAME = 'Nostimo'
// Shown on the privacy page. Empty = the contact line is hidden.
export const CONTACT_EMAIL = ''

export const DEFAULT_LANG = 'el' as const
export const LANGS = ['el', 'en'] as const
export type Lang = (typeof LANGS)[number]

export const GUEST_AI_LIMIT_PER_DAY = 3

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
  { key: 'sklavenitis', name: 'Σκλαβενίτης' },
  { key: 'ab', name: 'ΑΒ Βασιλόπουλος' },
  { key: 'masoutis', name: 'Μασούτης' },
  { key: 'lidl', name: 'Lidl' },
  { key: 'mymarket', name: 'My Market' },
  { key: 'kritikos', name: 'Κρητικός' },
  { key: 'galaxias', name: 'Γαλαξίας' },
  { key: 'chalkiadakis', name: 'Χαλκιαδάκης' },
  { key: 'synka', name: 'ΣΥΝ.ΚΑ' },
  { key: 'marketin', name: 'Market In' },
  { key: 'bazaar', name: 'Bazaar' },
] as const
export type StoreKey = (typeof STORES)[number]['key']
