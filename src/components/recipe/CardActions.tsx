import { Check, Heart, ShoppingBasket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useFavouriteIds, useToggleFavourite } from '@/lib/favourites'
import type { Recipe } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useSelection } from '@/state/selection'

export function CookThisButton({ recipe, imageUrl, servings, className, size = 'default' }: { recipe: Recipe; imageUrl?: string | null; servings?: number; className?: string; size?: 'default' | 'lg' | 'sm' }) {
  const { t } = useTranslation()
  const sel = useSelection()
  const on = sel.has(recipe.id)
  const click = () => {
    sel.toggle({ recipe_id: recipe.id, title: recipe.title, servings: servings ?? recipe.servings, base_servings: recipe.servings, image_url: imageUrl ?? recipe.image_url })
    toast.success(t(on ? 'selection.removed' : 'selection.added'))
  }
  return (
    <Button size={size} variant={on ? 'secondary' : 'default'} onClick={click} aria-pressed={on} className={cn('flex-1', className)}>
      {on ? <Check /> : <ShoppingBasket />}
      {on ? t('recipe.in_selection') : t('recipe.cook_this')}
    </Button>
  )
}

export function SaveButton({ recipeId, withLabel, className, size, variant = 'outline' }: { recipeId: string; withLabel?: boolean; className?: string; size?: 'default' | 'lg'; variant?: 'outline' | 'ghost' }) {
  const { t } = useTranslation()
  const { data: favs } = useFavouriteIds()
  const toggle = useToggleFavourite()
  const on = favs?.has(recipeId) ?? false
  return (
    <Button
      variant={variant}
      size={withLabel ? size ?? 'default' : size === 'lg' ? 'icon-lg' : 'icon'}
      onClick={() => toggle(recipeId, on)}
      aria-pressed={on}
      aria-label={t('recipe.save')}
      className={className}
    >
      <Heart className={cn(on && 'fill-primary text-primary')} />
      {withLabel && t('recipe.save')}
    </Button>
  )
}

export function CardActions({ recipe, imageUrl }: { recipe: Recipe; imageUrl?: string | null }) {
  return (
    <div className="flex gap-2 pt-1">
      <CookThisButton recipe={recipe} imageUrl={imageUrl} />
      <SaveButton recipeId={recipe.id} />
    </div>
  )
}
