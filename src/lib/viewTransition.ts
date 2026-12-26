import { flushSync } from 'react-dom'

// Runs a navigation as a view transition, where the browser supports one: elements that share a
// view-transition-name on both pages morph from one to the other. Anywhere else, and with
// reduced motion, the navigation just happens.
export function withViewTransition(update: () => void) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || still) return update()
  document.startViewTransition(() => flushSync(update))
}

// The name a recipe's photo carries on the card it was tapped on and on its recipe page.
export const photoName = (recipeId: string) => `recipe-photo-${recipeId}`
