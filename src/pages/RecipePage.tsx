import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChefHat, ChevronDown, Clock, Flame, MessageSquare, Minus, Plus, Star, Store, Users } from 'lucide-react'
import { Fragment, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AnimatedNumber } from '@/components/motion/AnimatedNumber'
import { MotionSlot } from '@/components/motion/MotionSlot'
import { PriceLabel, TierBadge, totalSource } from '@/components/recipe/Badges'
import { AddToPlan } from '@/components/recipe/AddToPlan'
import { CookThisButton, SaveButton } from '@/components/recipe/CardActions'
import { RecipeImage } from '@/components/recipe/RecipeImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { APP_NAME, APP_TITLE, PRICE_HEADLINE } from '@/config'
import { useHeroImages, useRecipe, useStorePrices, useVideo } from '@/lib/api'
import { eur, num, qty, shortDate } from '@/lib/format'
import { storeName, storeTotals } from '@/lib/stores'
import { supabase } from '@/lib/supabase'
import type { RecipeFull } from '@/lib/types'
import { cn } from '@/lib/utils'
import { photoName } from '@/lib/viewTransition'
import { useAuth } from '@/state/auth'
import { useSelection } from '@/state/selection'

// Scroll motion (GSAP) arrives as its own file once the page is up; see MotionSlot.
const RecipeMotion = lazy(() => import('@/components/recipe/RecipeMotion').catch(() => ({ default: () => null })))

// Delay for the CSS intro (.intro in index.css), in milliseconds.
const delay = (ms: number) => ({ '--d': ms }) as CSSProperties

// Protein, carbs, fat: the same validated colours as the planner charts (PlanCharts.tsx), so a
// colour means the same thing everywhere. The names and numbers under the bar carry the meaning.
const MACRO_COLOURS = ['#c2603d', '#2f6fb3', '#d99a00']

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
  // Keyed, so moving to another recipe starts fresh: servings, intro and motion.
  return <Recipe key={recipe.id} recipe={recipe} />
}

function Recipe({ recipe }: { recipe: RecipeFull }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const sel = useSelection()
  const inSel = sel.items.find((i) => i.recipe_id === recipe.id)
  const [servings, setServings] = useState(inSel?.servings ?? recipe.servings)
  const [touched, setTouched] = useState(false) // servings changed here: quantities tick over
  const factor = servings / recipe.servings
  const step = (d: number) => {
    setTouched(true)
    setServings((s) => s + d)
  }
  // Set once attached; the motion waits for it (see Landing.tsx for why a ref is not enough).
  const [root, setRoot] = useState<HTMLElement | null>(null)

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

  // The cheapest chain, only when it actually beats the typical total.
  const cheapest = stores[0] && stores[0].total < total - 0.005 ? stores[0] : undefined
  const below = cheapest ? Math.round((1 - cheapest.total / total) * 100) : 0
  const override = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('price') : null
  const headline = override === 'typical' || override === 'cheapest' ? override : PRICE_HEADLINE
  const storesRef = useRef<HTMLElement>(null)
  const scrollToStores = () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    storesRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }

  useEffect(() => {
    document.title = `${recipe.title} · ${APP_TITLE}`
    return () => {
      document.title = APP_TITLE
    }
  }, [recipe.title])

  return (
    <article ref={setRoot} className="container-page pb-28 pt-4 sm:pt-8">
      <Button variant="ghost" size="sm" className="-ml-2 mb-3" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
        <ArrowLeft />
        {t('common.back')}
      </Button>

      {/* Header */}
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        {/* The photo carries the same view-transition-name as the recipe card it was opened from,
            so the card's photo grows into this one (see RecipeCard). */}
        <div data-anim="hero-img" style={{ viewTransitionName: photoName(recipe.id) }} className="relative overflow-hidden rounded-[1.75rem] shadow-[0_40px_80px_-40px_oklch(0.3_0.05_40/0.5)]">
          <RecipeImage src={heroSrc} alt={recipe.title} className="intro-zoom aspect-[4/3] w-full" />
          <TierBadge tier={recipe.cost_tier} className="absolute left-4 top-4" />
        </div>

        <div>
          {/* Word by word rise. The words are hidden from screen readers, which read the label. */}
          <h1 aria-label={recipe.title} className="text-balance text-3xl font-semibold leading-tight sm:text-4xl">
            {recipe.title.split(' ').map((word, i) => (
              <Fragment key={i}>
                <span aria-hidden className="intro inline-block" style={delay(60 + i * 45)}>{word}</span>{' '}
              </Fragment>
            ))}
          </h1>
          {recipe.description && <p className="intro mt-3 text-lg text-muted-foreground" style={delay(260)}>{recipe.description}</p>}

          <div className="intro mt-5 flex flex-wrap items-center gap-2 text-sm" style={delay(320)}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5"><Clock className="size-4 text-primary" />{t('recipe.prep')} {recipe.prep_min}′ · {t('recipe.cook')} {recipe.cook_min}′</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5"><Flame className="size-4 text-primary" />{t('nutrition.kcal_short', { n: recipe.kcal })}</span>
            {recipe.rating_count > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5"><Star className="size-4 fill-amber-400 text-amber-400" />{num(recipe.rating_avg ?? 0, 1)} ({recipe.rating_count})</span>
            )}
          </div>

          {/* Cost + servings */}
          <div className="intro mt-6 grid grid-cols-2 gap-4 rounded-3xl border bg-card p-5 shadow-[0_24px_48px_-36px_oklch(0.3_0.05_40/0.4)]" style={delay(380)}>
            {headline === 'cheapest' && cheapest ? (
              <>
                {/* Draft B: the cheapest chain leads, the typical total sits under it. */}
                <div>
                  <p className="text-xs text-muted-foreground">{t('recipe.cheapest_chain')} · <span className="font-medium text-foreground">{storeName(cheapest.store)}</span></p>
                  <p className="mt-0.5 font-heading text-3xl font-semibold tabular-nums"><AnimatedNumber value={cheapest.total} /></p>
                  {/* Real when at least half of the lines have a real price at this chain. */}
                  <PriceLabel source={cheapest.real * 2 >= cheapest.items ? 'posokanei' : 'ai_estimate'} className="mt-1" />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t('recipe.typical_total')} <span className="tabular-nums"><AnimatedNumber value={total} /></span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('recipe.cost_per_person')}</p>
                  <p className="mt-0.5 font-heading text-3xl font-semibold tabular-nums">{eur(cheapest.total / servings)}</p>
                  {/* Arrow first, so it can't be left alone on a line when the text wraps. */}
                  <button type="button" onClick={scrollToStores} className="mt-1 flex items-start gap-0.5 text-left text-xs font-medium text-success hover:underline">
                    <ChevronDown className="mt-px size-3.5 shrink-0" />
                    {t('recipe.below_typical', { pct: below })}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs text-muted-foreground">{t('recipe.total_cost')}</p>
                  <p className="mt-0.5 font-heading text-3xl font-semibold tabular-nums"><AnimatedNumber value={total} /></p>
                  <PriceLabel source={source} className="mt-1" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('recipe.cost_per_person')}</p>
                  <p className="mt-0.5 font-heading text-3xl font-semibold tabular-nums">{eur(recipe.cost_per_person)}</p>
                </div>
                {/* Draft A: today's typical total stays, the cheapest chain is one tap from it. */}
                {headline === 'typical' && cheapest && (
                  <button
                    type="button"
                    onClick={scrollToStores}
                    className="col-span-2 flex items-center gap-3 rounded-2xl bg-success/10 px-3.5 py-2.5 text-left ring-1 ring-success/25 transition-colors hover:bg-success/15"
                  >
                    <Store className="size-4 shrink-0 text-success" />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block text-xs text-muted-foreground">{t('recipe.cheapest_chain')}</span>
                      <span className="block font-medium">{storeName(cheapest.store)}</span>
                    </span>
                    <span className="shrink-0 text-right leading-tight">
                      <span className="block font-semibold tabular-nums"><AnimatedNumber value={cheapest.total} /></span>
                      <span aria-hidden className="block text-xs font-medium tabular-nums text-success">−{below}%</span>
                      <span className="sr-only">{t('recipe.below_typical', { pct: below })}</span>
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                )}
              </>
            )}
            <div className="col-span-2 flex items-center justify-between border-t pt-4">
              <span className="inline-flex items-center gap-2 text-sm font-medium"><Users className="size-4" />{t('recipe.servings')}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" aria-label="−" disabled={servings <= 1} onClick={() => step(-1)}><Minus /></Button>
                <span className="w-10 overflow-hidden text-center text-lg font-semibold tabular-nums" aria-live="polite">
                  <span key={servings} className={cn('inline-block', touched && 'tick')}>{servings}</span>
                </span>
                <Button variant="outline" size="icon" aria-label="+" disabled={servings >= 20} onClick={() => step(1)}><Plus /></Button>
              </div>
            </div>
          </div>

          <div className="intro mt-4 flex flex-wrap gap-2" style={delay(440)}>
            <CookThisButton recipe={recipe} servings={servings} size="lg" />
            <SaveButton recipeId={recipe.id} size="lg" />
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              <Link to={`/recipe/${recipe.id}/cook`}><ChefHat />{t('recipe.start_cooking')}</Link>
            </Button>
            <AddToPlan recipeId={recipe.id} />
          </div>

          {recipe.tags?.length > 0 && (
            <ul className="intro mt-5 flex flex-wrap gap-1.5" style={delay(500)} aria-label={t('recipe.tags')}>
              {recipe.tags.map((tag) => <li key={tag} className="rounded-full bg-secondary px-2.5 py-1 text-xs">#{tag}</li>)}
            </ul>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-8">
          <section>
            <h2 data-anim="rise" className="text-2xl font-semibold">{t('recipe.ingredients')}</h2>
            {/* The ingredients as a till receipt, like the one on the landing page. It ends in
                the same total as the cost card: the line prices add up to it. */}
            <div className="mt-4 drop-shadow-[0_16px_20px_oklch(0.25_0.04_40/0.14)]">
              <div data-anim="receipt" className="receipt bg-card pb-7">
                <p className="flex items-baseline justify-between gap-3 px-4 pt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:px-5">
                  <span>{APP_NAME}</span>
                  <span>{t('common.servings', { count: servings })}</span>
                </p>
                <ul className="mt-2 divide-y divide-dashed divide-foreground/15 border-y border-dashed border-foreground/15">
                  {lines.map((l) => (
                    // Phones: the price label gets its own line under the name, so the row never runs
                    // off a narrow screen. From sm up it sits under the price, as before.
                    <li key={l.id} data-anim="receipt-line" className="grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:px-5">
                      <span className="overflow-hidden text-sm font-medium tabular-nums text-muted-foreground sm:row-span-2">
                        <span key={servings} className={cn('inline-block', touched && 'tick')}>{qty(l.quantity * factor, l.unit)}</span>
                      </span>
                      <span className="min-w-0 sm:row-span-2">
                        {l.name}
                        {/* The space lets a long name wrap before the tag instead of running into the price. */}
                        {l.optional && <>{' '}<span className="ml-0.5 whitespace-nowrap text-xs text-muted-foreground">({t('recipe.optional_tag')})</span></>}
                      </span>
                      <span className="text-right text-sm font-medium tabular-nums"><AnimatedNumber value={l.est_price * factor} /></span>
                      <span className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-3 sm:justify-self-end">
                        <PriceLabel source={l.price_source} date={l.price_date} />
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-4 sm:px-5">
                  <span className="font-mono text-sm font-bold uppercase tracking-[0.14em]">{t('common.total')}</span>
                  <span className="flex items-center gap-2.5">
                    <PriceLabel source={source} />
                    <span className="font-heading text-2xl font-semibold tabular-nums"><AnimatedNumber value={total} /></span>
                  </span>
                </div>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('price.prorated')}</p>
          </section>

          <Nutrition recipe={recipe} servings={servings} />

          {stores.length > 0 && (
            <section ref={storesRef} className="scroll-mt-24">
              <div data-anim="rise">
                <h2 className="flex items-center gap-2 text-2xl font-semibold"><Store className="size-5 text-primary" />{t('recipe.stores_title')}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t('recipe.stores_sub')}</p>
              </div>
              <ol className="mt-4 space-y-2">
                {(allStores ? stores : stores.slice(0, 5)).map((s, i) => (
                  <li key={s.store} className={cn('rounded-2xl border px-4 py-3', i === 0 ? 'border-success/50 bg-success/10' : 'bg-card')}>
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {storeName(s.store)}
                          {i === 0 && <span className="ml-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-medium text-white">{t('recipe.cheapest')}</span>}
                        </p>
                        <p className="text-xs text-muted-foreground">{t('recipe.stores_coverage', { real: s.real, total: s.items })}</p>
                      </div>
                      <span className="font-semibold tabular-nums"><AnimatedNumber value={s.total} /></span>
                    </div>
                    {/* Length from zero against the dearest chain, so the gaps read true. The price
                        next to it is the value; the bar only shows it. */}
                    <span aria-hidden className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
                      <span
                        data-anim="bar"
                        className={cn('block h-full origin-left rounded-full', i === 0 ? 'bg-success' : 'bg-foreground/30')}
                        style={{ width: `${(s.total / stores[stores.length - 1].total) * 100}%` }}
                      />
                    </span>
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
            <h2 data-anim="rise" className="text-2xl font-semibold">{t('recipe.steps')}</h2>
            <ol className="mt-4 space-y-5">
              {recipe.recipe_steps.map((s, i, all) => (
                <li key={s.id} className="relative flex gap-4">
                  {/* The line down to the next step: a pale track, and a tomato line the scroll
                      motion draws over it. Without motion only the track shows. */}
                  {i < all.length - 1 && (
                    <>
                      <span aria-hidden className="absolute -bottom-5 left-[calc(1.125rem-1px)] top-9 w-0.5 bg-terracotta-soft" />
                      <span data-anim="step-fill" aria-hidden className="absolute -bottom-5 left-[calc(1.125rem-1px)] top-9 w-0.5 origin-top bg-primary" style={{ transform: 'scaleY(0)' }} />
                    </>
                  )}
                  <span data-anim="step-dot" className="step-dot relative grid size-9 shrink-0 place-items-center rounded-full bg-terracotta-soft font-semibold text-primary">{i + 1}</span>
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

      {/* Starts once the store prices have settled, so the sections are in place when it measures. */}
      {root && !prices.isLoading && (
        <MotionSlot>
          <RecipeMotion root={root} />
        </MotionSlot>
      )}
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
  // Share of the energy from protein, carbs and fat (4, 4 and 9 kcal per gram).
  const energy = [recipe.protein_g * 4, recipe.carbs_g * 4, recipe.fat_g * 9]
  const sum = energy.reduce((a, b) => a + b, 0)
  const share = energy.map((e) => (sum > 0 ? Math.round((e / sum) * 100) : 0))
  return (
    <section data-anim="rise">
      <h2 className="text-2xl font-semibold">{t('nutrition.title')}</h2>
      <div className="mt-4 rounded-3xl border bg-card p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">{t('nutrition.kcal')}</span>
          <span className="font-heading text-4xl font-semibold tabular-nums">
            <span data-count={recipe.kcal}>{num(recipe.kcal)}</span>
            <span className="ml-1 font-sans text-base font-normal text-muted-foreground">kcal</span>
          </span>
        </div>
        {sum > 0 && (
          <>
            {/* Segments sit 2px apart; the numbers below name them. */}
            <div aria-hidden className="mt-4 flex h-2.5 gap-0.5">
              {energy.map((e, i) => (
                <span key={i} data-anim="macro" className="h-full origin-left first:rounded-l-[4px] last:rounded-r-[4px]" style={{ width: `${(e / sum) * 100}%`, background: MACRO_COLOURS[i] }} />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('nutrition.energy_split')}</p>
          </>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-x-2 gap-y-4 border-t pt-4 text-center sm:grid-cols-4">
          {macros.map((m, i) => (
            <div key={m.k}>
              <dt className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                {i < 3 && sum > 0 && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: MACRO_COLOURS[i] }} />}
                <span className="min-w-0">{t(`nutrition.${m.k}`)}</span>
              </dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{num(m.v, 1)} g</dd>
              {i < 3 && sum > 0 && <dd className="text-[11px] tabular-nums text-muted-foreground">{share[i]}%</dd>}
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
    <section data-anim="rise">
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
    <section data-anim="rise">
      <h2 className="text-lg font-semibold">{t('recipe.rate')}</h2>
      <div className="mt-2 flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n}/5`}
            onMouseEnter={() => setHover(n)}
            onClick={() => requireUser('save') && rate.mutate(n)}
            className="rounded-full p-1 transition-transform hover:scale-110 active:scale-90"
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
