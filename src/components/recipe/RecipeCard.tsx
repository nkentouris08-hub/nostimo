import { Clock, Flame, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { COST_TIERS, type CostTier } from '@/config'
import { eur } from '@/lib/format'
import type { RecipeFull } from '@/lib/types'
import { cn } from '@/lib/utils'
import { PriceLabel, TierBadge, totalSource } from './Badges'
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
        <RecipeImage src={img} alt={recipe.title} pending={imagePending} className="aspect-[4/3] w-full transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        <TierBadge tier={recipe.cost_tier} className="absolute left-3 top-3" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-lg font-semibold leading-snug">
          <Link to={`/recipe/${recipe.id}`} className="hover:text-primary">{recipe.title}</Link>
        </h3>
        {recipe.description && <p className="line-clamp-2 text-sm text-muted-foreground">{recipe.description}</p>}

        <dl className="mt-auto grid grid-cols-2 gap-3 border-t pt-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">{t('card.total')}</dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cn('font-heading text-xl font-semibold tabular-nums', over ? 'text-destructive' : 'text-primary')}>{eur(recipe.total_cost)}</span>
              <PriceLabel source={totalSource(recipe.recipe_ingredients)} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('card.per_person')}</dt>
            <dd className="mt-0.5 font-heading text-xl font-semibold tabular-nums">{eur(recipe.cost_per_person)}</dd>
          </div>
          <div className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Flame className="size-3.5" />{t('nutrition.kcal_short', { n: recipe.kcal })}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{t('card.time', { count: recipe.prep_min + recipe.cook_min })}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{t('common.servings', { count: recipe.servings })}</span>
          </div>
        </dl>
        {budget != null && (
          // How much of the budget this recipe uses. The words carry the meaning; the bar only shows it.
          <div className="flex items-center gap-3">
            <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.07]">
              <span
                data-anim="meter"
                className={cn('block h-full origin-left rounded-full', over ? 'bg-destructive' : 'bg-success')}
                style={{ width: `${Math.min(100, (recipe.total_cost / budget) * 100)}%` }}
              />
            </span>
            <p className={cn('shrink-0 text-xs font-medium', over ? 'text-destructive' : 'text-success')}>{over ? t('search.over_budget') : t('search.within_budget')}</p>
          </div>
        )}
        {extra}
      </div>
    </article>
  )
}

// While the AI works. With a tier it is the back of that tier's card: its badge and a big €.
export function RecipeCardSkeleton({ tier }: { tier?: CostTier }) {
  return (
    <div className="overflow-hidden rounded-3xl border bg-card">
      <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden">
        <div className="absolute inset-0 animate-pulse bg-muted" />
        {tier && (
          <>
            <TierBadge tier={tier} className="absolute left-3 top-3" />
            <span aria-hidden className="relative font-heading text-7xl font-semibold tracking-tight text-primary/15">{'€'.repeat(COST_TIERS.indexOf(tier) + 1)}</span>
          </>
        )}
      </div>
      <div className="space-y-3 p-5">
        <div className="h-5 w-32 animate-pulse rounded-full bg-muted" />
        <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-12 w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
