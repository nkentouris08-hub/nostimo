import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChefHat, Clock, Flame, MessageSquare, Minus, Plus, Star, Store, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PriceLabel, TierBadge, totalSource } from '@/components/recipe/Badges'
import { AddToPlan } from '@/components/recipe/AddToPlan'
import { CookThisButton, SaveButton } from '@/components/recipe/CardActions'
import { RecipeImage } from '@/components/recipe/RecipeImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { APP_TITLE } from '@/config'
import { useHeroImages, useRecipe, useStorePrices, useVideo } from '@/lib/api'
import { eur, num, qty, shortDate } from '@/lib/format'
import { storeName, storeTotals } from '@/lib/stores'
import { supabase } from '@/lib/supabase'
import type { RecipeFull } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'
import { useSelection } from '@/state/selection'

export default function RecipePage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const { data: recipe, isLoading } = useRecipe(id)

  if (isLoading) return <RecipeSkeleton />
  if (!recipe)
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-semibold">{t('recipe.not_found')}</h1>
        <Button asChild variant="outline" className="mt-6"><Link to="/">{t('common.go_home')}</Link></Button>
      </div>
    )
  return <Recipe recipe={recipe} />
}

function Recipe({ recipe }: { recipe: RecipeFull }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const sel = useSelection()
  const inSel = sel.items.find((i) => i.recipe_id === recipe.id)
  const [servings, setServings] = useState(inSel?.servings ?? recipe.servings)
  const factor = servings / recipe.servings

  // Keep the cooking selection in step with the servings shown here.
  useEffect(() => {
    if (inSel && inSel.servings !== servings) sel.setServings(recipe.id, servings)
  }, [servings, inSel, sel, recipe.id])

  // A recipe whose picture failed earlier gets it redrawn now; poll until it lands.
  const heroImg = useHeroImages(recipe.image_url ? [] : [recipe.id])
  const heroSrc = recipe.image_url ?? heroImg.data?.[recipe.id] ?? null

  const lines = recipe.recipe_ingredients
  const total = recipe.total_cost * factor
  const source = totalSource(lines)
  const ids = useMemo(() => lines.map((l) => l.ingredient_id).filter((x): x is string => Boolean(x)), [lines])
  const prices = useStorePrices(ids)
  const stores = useMemo(() => storeTotals(lines, prices.data ?? [], factor), [lines, prices.data, factor])
  const [allStores, setAllStores] = useState(false)

  useEffect(() => {
    document.title = `${recipe.title} · ${APP_TITLE}`
    return () => {
      document.title = APP_TITLE
    }
  }, [recipe.title])

  return (
    <article className="container-page pb-28 pt-4 sm:pt-8">
      <Button variant="ghost" size="sm" className="-ml-2 mb-3" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
        <ArrowLeft />
        {t('common.back')}
      </Button>

      {/* Header */}
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <div className="relative overflow-hidden rounded-[1.75rem]">
          <RecipeImage src={heroSrc} alt={recipe.title} className="aspect-[4/3] w-full" />
          <TierBadge tier={recipe.cost_tier} className="absolute left-4 top-4" />
        </div>

        <div>
          <h1 className="text-balance text-3xl font-semibold leading-tight sm:text-4xl">{recipe.title}</h1>
          {recipe.description && <p className="mt-3 text-lg text-muted-foreground">{recipe.description}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{t('recipe.prep')} {recipe.prep_min}′ · {t('recipe.cook')} {recipe.cook_min}′</span>
            <span className="inline-flex items-center gap-1.5"><Flame className="size-4" />{t('nutrition.kcal_short', { n: recipe.kcal })}</span>
            {recipe.rating_count > 0 && (
              <span className="inline-flex items-center gap-1.5"><Star className="size-4 fill-amber-400 text-amber-400" />{num(recipe.rating_avg ?? 0, 1)} ({recipe.rating_count})</span>
            )}
          </div>

          {/* Cost + servings */}
          <div className="mt-6 grid grid-cols-2 gap-4 rounded-3xl border bg-card p-5">
            <div>
              <p className="text-xs text-muted-foreground">{t('recipe.total_cost')}</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums">{eur(total)}</p>
              <PriceLabel source={source} className="mt-1" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('recipe.cost_per_person')}</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums">{eur(recipe.cost_per_person)}</p>
            </div>
            <div className="col-span-2 flex items-center justify-between border-t pt-4">
              <span className="inline-flex items-center gap-2 text-sm font-medium"><Users className="size-4" />{t('recipe.servings')}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" aria-label="−" disabled={servings <= 1} onClick={() => setServings((s) => s - 1)}><Minus /></Button>
                <span className="w-10 text-center text-lg font-semibold tabular-nums" aria-live="polite">{servings}</span>
                <Button variant="outline" size="icon" aria-label="+" disabled={servings >= 20} onClick={() => setServings((s) => s + 1)}><Plus /></Button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <CookThisButton recipe={recipe} servings={servings} size="lg" />
            <SaveButton recipeId={recipe.id} size="lg" />
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              <Link to={`/recipe/${recipe.id}/cook`}><ChefHat />{t('recipe.start_cooking')}</Link>
            </Button>
            <AddToPlan recipeId={recipe.id} />
          </div>

          {recipe.tags?.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-1.5" aria-label={t('recipe.tags')}>
              {recipe.tags.map((tag) => <li key={tag} className="rounded-full bg-secondary px-2.5 py-1 text-xs">#{tag}</li>)}
            </ul>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-8">
          <section>
            <h2 className="text-2xl font-semibold">{t('recipe.ingredients')}</h2>
            <ul className="mt-4 divide-y rounded-3xl border bg-card">
              {lines.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-20 shrink-0 text-sm font-medium tabular-nums text-muted-foreground">{qty(l.quantity * factor, l.unit)}</span>
                  <span className="min-w-0 flex-1">
                    {l.name}
                    {l.optional && <span className="ml-1.5 text-xs text-muted-foreground">({t('recipe.optional_tag')})</span>}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-medium tabular-nums">{eur(l.est_price * factor)}</span>
                    <PriceLabel source={l.price_source} date={l.price_date} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{t('price.prorated')}</p>
          </section>

          <Nutrition recipe={recipe} servings={servings} />

          {stores.length > 0 && (
            <section>
              <h2 className="flex items-center gap-2 text-2xl font-semibold"><Store className="size-5 text-primary" />{t('recipe.stores_title')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('recipe.stores_sub')}</p>
              <ol className="mt-4 space-y-2">
                {(allStores ? stores : stores.slice(0, 5)).map((s, i) => (
                  <li key={s.store} className={cn('flex items-center gap-3 rounded-2xl border px-4 py-3', i === 0 ? 'border-success/50 bg-success/10' : 'bg-card')}>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {storeName(s.store)}
                        {i === 0 && <span className="ml-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-medium text-white">{t('recipe.cheapest')}</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">{t('recipe.stores_coverage', { real: s.real, total: s.items })}</p>
                    </div>
                    <span className="font-semibold tabular-nums">{eur(s.total)}</span>
                  </li>
                ))}
              </ol>
              {stores.length > 5 && (
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAllStores((v) => !v)}>
                  {allStores ? t('recipe.fewer_stores') : t('recipe.all_stores', { count: stores.length })}
                </Button>
              )}
            </section>
          )}
        </div>

        <div className="space-y-10">
          <section>
            <h2 className="text-2xl font-semibold">{t('recipe.steps')}</h2>
            <ol className="mt-4 space-y-5">
              {recipe.recipe_steps.map((s, i) => (
                <li key={s.id} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-terracotta-soft font-semibold text-primary">{i + 1}</span>
                  <p className="pt-1.5 leading-relaxed">{s.text}</p>
                </li>
              ))}
            </ol>
            <Button asChild className="mt-6" size="lg">
              <Link to={`/recipe/${recipe.id}/cook`}><ChefHat />{t('recipe.start_cooking')}</Link>
            </Button>
          </section>

          <Video recipeId={recipe.id} />
          <Rating recipeId={recipe.id} />
          <p className="text-xs text-muted-foreground">{t('ai.disclaimer')}</p>
        </div>
      </div>
    </article>
  )
}

function Nutrition({ recipe, servings }: { recipe: RecipeFull; servings: number }) {
  const { t } = useTranslation()
  const macros = [
    { k: 'protein', v: recipe.protein_g },
    { k: 'carbs', v: recipe.carbs_g },
    { k: 'fat', v: recipe.fat_g },
    { k: 'fibre', v: recipe.fibre_g },
  ]
  return (
    <section>
      <h2 className="text-2xl font-semibold">{t('nutrition.title')}</h2>
      <div className="mt-4 rounded-3xl border bg-card p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">{t('nutrition.kcal')}</span>
          <span className="text-3xl font-semibold tabular-nums">{num(recipe.kcal)}<span className="ml-1 text-base font-normal text-muted-foreground">kcal</span></span>
        </div>
        <dl className="mt-4 grid grid-cols-4 gap-2 border-t pt-4 text-center">
          {macros.map((m) => (
            <div key={m.k}>
              <dt className="text-xs text-muted-foreground">{t(`nutrition.${m.k}`)}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{num(m.v, 1)} g</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          {t('nutrition.total_for', { count: servings, kcal: num(recipe.kcal * servings) })}. {t('nutrition.estimate_note')}
        </p>
      </div>
    </section>
  )
}

// One YouTube reference video. Hidden entirely if nothing was found.
function Video({ recipeId }: { recipeId: string }) {
  const { t } = useTranslation()
  const { data } = useVideo(recipeId)
  const [play, setPlay] = useState(false)
  if (!data?.video_id) return null
  return (
    <section>
      <h2 className="text-2xl font-semibold">{t('recipe.video_title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('recipe.video_note')}</p>
      <div className="mt-4 overflow-hidden rounded-3xl border bg-black">
        {play ? (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${data.video_id}?autoplay=1&rel=0`}
            title={data.video_title ?? 'YouTube'}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group relative block w-full" aria-label={data.video_title ?? 'YouTube'}>
            <img src={`https://i.ytimg.com/vi/${data.video_id}/hqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-105">
                <svg viewBox="0 0 24 24" className="ml-1 size-7 fill-current" aria-hidden><path d="M8 5v14l11-7z" /></svg>
              </span>
            </span>
          </button>
        )}
      </div>
      {data.video_title && <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{data.video_title}</p>}
    </section>
  )
}

function Rating({ recipeId }: { recipeId: string }) {
  const { t } = useTranslation()
  const { user, requireUser } = useAuth()
  const qc = useQueryClient()
  const [hover, setHover] = useState(0)
  const [asking, setAsking] = useState(false) // the review card, opened right after a rating
  const [text, setText] = useState('')
  const mine = useQuery({
    queryKey: ['my-rating', recipeId, user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data } = await supabase.from('ratings').select('stars,review').eq('recipe_id', recipeId).maybeSingle()
      return { stars: (data?.stars as number | undefined) ?? 0, review: (data?.review as string | null | undefined) ?? null }
    },
  })
  const reviews = useQuery({
    queryKey: ['reviews', recipeId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('recipe_reviews', { rid: recipeId, lim: 20 })
      if (error) throw error
      return (data ?? []) as { stars: number; review: string; created_at: string; name: string | null }[]
    },
  })
  const rate = useMutation({
    mutationFn: async (stars: number) => {
      const { error } = await supabase.from('ratings').upsert({ user_id: user!.id, recipe_id: recipeId, stars })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(t('recipe.rated'))
      qc.invalidateQueries({ queryKey: ['my-rating', recipeId] })
      qc.invalidateQueries({ queryKey: ['recipe', recipeId] })
      setText(mine.data?.review ?? '')
      setAsking(true)
    },
    onError: () => toast.error(t('common.error_generic')),
  })
  const sendReview = useMutation({
    mutationFn: async () => {
      const review = text.trim().slice(0, 600) || null
      const { error } = await supabase.from('ratings').update({ review }).eq('user_id', user!.id).eq('recipe_id', recipeId)
      if (error) throw error
    },
    onSuccess: () => {
      toast.success(t('recipe.review_saved'))
      setAsking(false)
      qc.invalidateQueries({ queryKey: ['my-rating', recipeId] })
      qc.invalidateQueries({ queryKey: ['reviews', recipeId] })
    },
    onError: () => toast.error(t('common.error_generic')),
  })
  const value = hover || mine.data?.stars || 0
  const list = reviews.data ?? []
  return (
    <section>
      <h2 className="text-lg font-semibold">{t('recipe.rate')}</h2>
      <div className="mt-2 flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n}/5`}
            onMouseEnter={() => setHover(n)}
            onClick={() => requireUser('save') && rate.mutate(n)}
            className="rounded-full p-1 transition-transform hover:scale-110"
          >
            <Star className={cn('size-7', n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')} />
          </button>
        ))}
      </div>

      {!asking && mine.data?.stars ? (
        <button type="button" onClick={() => { setText(mine.data?.review ?? ''); setAsking(true) }} className="mt-2 text-sm font-medium text-primary hover:underline">
          {mine.data.review ? t('recipe.review_edit') : t('recipe.review_add')}
        </button>
      ) : null}

      {asking && (
        <div className="mt-4 rounded-3xl border bg-terracotta-soft/60 p-5 animate-in fade-in-0 slide-in-from-top-2">
          <p className="text-lg font-semibold">{t('recipe.review_title')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('recipe.review_sub')}</p>
          <Textarea
            autoFocus
            value={text}
            maxLength={600}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('recipe.review_placeholder')}
            className="mt-3 min-h-24 bg-background"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button onClick={() => sendReview.mutate()} disabled={sendReview.isPending || (!text.trim() && !mine.data?.review)}>
              <MessageSquare />
              {t('recipe.review_send')}
            </Button>
            <Button variant="ghost" onClick={() => setAsking(false)}>{t('recipe.review_later')}</Button>
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">{text.length}/600</span>
          </div>
        </div>
      )}

      {list.length > 0 && (
        <div className="mt-8">
          <h3 className="font-semibold">{t('recipe.reviews_title', { count: list.length })}</h3>
          <ul className="mt-3 space-y-3">
            {list.map((r, i) => (
              <li key={i} className="rounded-2xl border p-4">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">{r.name ?? t('recipe.review_anonymous')}</span>
                  <span className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('size-3.5', n <= r.stars ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30')} />)}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{shortDate(r.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{r.review}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function RecipeSkeleton() {
  return (
    <div className="container-page grid gap-8 pt-14 lg:grid-cols-[1.1fr_1fr]">
      <Skeleton className="aspect-[4/3] w-full rounded-[1.75rem]" />
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-36 w-full rounded-3xl" />
      </div>
    </div>
  )
}
