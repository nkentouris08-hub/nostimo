import { Clock, Flame, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { eur } from '@/lib/format'
import type { RecipeFull } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AiBadge, PriceLabel, TierBadge, totalSource } from './Badges'
import { RecipeImage } from './RecipeImage'

export function RecipeCard({
  recipe,
  imageUrl,
  imagePending,
  budget,
  extra,
  className,
}: {
  recipe: RecipeFull
  imageUrl?: string | null
  imagePending?: boolean
  budget?: number
  extra?: React.ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  const img = imageUrl ?? recipe.image_url
  const over = budget != null && recipe.total_cost > budget
  return (
    <article className={cn('lift group flex flex-col overflow-hidden rounded-3xl border bg-card', className)}>
      <Link to={`/recipe/${recipe.id}`} className="relative block" aria-label={recipe.title}>
        <RecipeImage src={img} alt={recipe.title} pending={imagePending} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.02]" />
        <TierBadge tier={recipe.cost_tier} className="absolute left-3 top-3" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <AiBadge className="self-start" />
        <h3 className="text-lg font-semibold leading-snug">
          <Link to={`/recipe/${recipe.id}`} className="hover:text-primary">{recipe.title}</Link>
        </h3>
        {recipe.description && <p className="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>}

        <dl className="mt-auto grid grid-cols-2 gap-3 border-t pt-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t('card.total')}</dt>
            <dd className="flex flex-wrap items-center gap-1.5 font-semibold">
              <span className={cn(over && 'text-destructive')}>{eur(recipe.total_cost)}</span>
              <PriceLabel source={totalSource(recipe.recipe_ingredients)} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('card.per_person')}</dt>
            <dd className="font-semibold">{eur(recipe.cost_per_person)}</dd>
          </div>
          <div className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Flame className="size-3.5" />{t('nutrition.kcal_short', { n: recipe.kcal })}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{t('card.time', { count: recipe.prep_min + recipe.cook_min })}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{t('common.servings', { count: recipe.servings })}</span>
          </div>
        </dl>
        {budget != null && (
          <p className={cn('text-xs', over ? 'text-destructive' : 'text-success')}>{over ? t('search.over_budget') : t('search.within_budget')}</p>
        )}
        {extra}
      </div>
    </article>
  )
}

export function RecipeCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border">
      <div className="aspect-[4/3] w-full animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-32 animate-pulse rounded-full bg-muted" />
        <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-12 w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
