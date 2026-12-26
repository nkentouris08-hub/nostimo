import { preloadable } from '@/lib/preload'

// The recipe page, loadable ahead of time: recipe cards preload it, so their photo can grow
// straight into the recipe page (RecipeCard.tsx).
export const [RecipePage, preloadRecipePage] = preloadable(() => import('@/pages/RecipePage'))
