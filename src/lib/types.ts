import type { Category, CostTier, StoreKey } from '@/config'

export type PriceSource = 'posokanei' | 'ai_estimate'

export interface RecipeIngredient {
  id: string
  ingredient_id: string | null
  name: string
  quantity: number
  unit: string
  quantity_canonical: number | null
  canonical_unit: 'kg' | 'l' | 'piece' | null
  optional: boolean
  category: Category
  est_price: number
  price_source: PriceSource
  price_date: string | null
  position: number
}

export interface RecipeStep {
  id: string
  position: number
  text: string
  image_url: string | null
}

export interface Recipe {
  id: string
  generation_group_id: string
  cost_tier: CostTier
  lang: 'el' | 'en'
  title: string
  description: string
  servings: number
  prep_min: number
  cook_min: number
  total_cost: number
  cost_per_person: number
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
  occasion: string | null
  cuisine: string | null
  diets: string[]
  tags: string[]
  image_url: string | null
  video_id: string | null
  video_title: string | null
  video_checked_at: string | null
  rating_avg: number | null
  rating_count: number
  // Translations into the other app language, made on first view (see lib/translate.ts).
  i18n?: Partial<Record<'el' | 'en', import('@/lib/translate').Overlay>> | null
  created_at: string
}

export interface RecipeFull extends Recipe {
  recipe_ingredients: RecipeIngredient[]
  recipe_steps: RecipeStep[]
}

export interface StorePrice {
  ingredient_id: string
  store: StoreKey
  price: number
  unit: 'kg' | 'l' | 'piece'
  captured_on: string
}

export interface SearchFilters {
  budget: number
  occasion: string
  people: number
  diets?: string[]
  exclusions?: string[]
  max_minutes?: number | null
  cuisine?: string | null
  have?: string[]
  mode?: 'search' | 'have'
  dish?: string | null
}

export interface GenerateResponse {
  generation_group_id: string
  cached: boolean
  recipes: RecipeFull[]
}
