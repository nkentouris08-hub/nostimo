import { ArrowRight, BadgeEuro, CalendarDays, ChefHat, Refrigerator, Scale, Store } from 'lucide-react'
import { Fragment, lazy, useEffect, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { MotionSlot } from '@/components/motion/MotionSlot'
import { CardActions } from '@/components/recipe/CardActions'
import { PriceLabel, TierBadge } from '@/components/recipe/Badges'
import { RecipeCard } from '@/components/recipe/RecipeCard'
import { SearchBar } from '@/components/search/SearchBar'
import { Button } from '@/components/ui/button'
import { APP_NAME, COST_TIERS, type CostTier } from '@/config'
import { useDemoRecipes } from '@/lib/api'
import { eur } from '@/lib/format'
import { filtersToParams } from '@/lib/searchParams'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'

// Numbers from a real generate-recipes run on 2026-12-18 (20 €, 4 people, family dinner).
const RECEIPT: { tier: CostTier; key: string; total: number }[] = [
  { tier: 'low', key: 'receipt_low', total: 3.03 },
  { tier: 'medium', key: 'receipt_medium', total: 12.76 },
  { tier: 'high', key: 'receipt_high', total: 14.84 },
]

const TIER_IMG: Record<CostTier, string> = { low: '/img/tier-low.webp', medium: '/img/tier-medium.webp', high: '/img/tier-high.webp' }

// Scroll motion (GSAP + Lenis) arrives as its own file after the page is up (see MotionSlot).
const LandingMotion = lazy(() => import('@/components/landing/LandingMotion').catch(() => ({ default: () => null })))

// Delay for the CSS intro (.intro in index.css), in milliseconds.
const delay = (ms: number) => ({ '--d': ms }) as CSSProperties

export default function Landing() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const demo = useDemoRecipes()
  // The page's container, set once it is attached. The motion waits for it: a child runs its setup
  // before React attaches the parent's ref, so on a repeat visit (motion file already loaded) a ref
  // would still be empty and nothing would animate.
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const title = t('landing.hero_title')

  return (
    <div ref={setRoot}>
      {/* Hero: the search is the first thing you can touch. */}
      <section className="relative overflow-hidden" data-anim="hero">
        <div className="container-page grid items-center gap-10 pb-16 pt-8 sm:pt-14 lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:pb-24">
          <div className="relative z-10">
            <p className="intro inline-flex items-center gap-2 rounded-full bg-terracotta-soft px-3 py-1 text-[13px] font-medium text-primary sm:text-sm">
              <BadgeEuro className="size-4" />
              {t('landing.hero_kicker')}
            </p>
            {/* Word by word rise. The words are hidden from screen readers, which read the label. */}
            <h1 aria-label={title} className="mt-5 text-balance text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.2rem]">
              {title.split(' ').map((word, i) => (
                <Fragment key={i}>
                  <span aria-hidden className="intro inline-block" style={delay(90 + i * 70)}>{word}</span>{' '}
                </Fragment>
              ))}
            </h1>
            <p className="intro mt-5 max-w-xl text-pretty text-lg text-muted-foreground" style={delay(420)}>{t('landing.hero_sub')}</p>
            <div className="intro mt-8" style={delay(520)}>
              <SearchBar onSubmit={(v) => navigate(`/search?${filtersToParams(v)}`)} />
            </div>
            <p className="intro mt-3 pl-2 text-sm text-muted-foreground" style={delay(620)}>{t('landing.hero_note')}</p>
          </div>

          <div className="relative">
            <div data-anim="hero-photo" className="relative overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-40px_oklch(0.3_0.05_40/0.5)]">
              <img src="/img/hero.webp" alt="" className="intro-photo aspect-[4/3] w-full object-cover lg:aspect-[5/6] lg:object-[38%_50%]" fetchPriority="high" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
            </div>
            <Receipt className="relative z-10 -mt-24 ml-auto mr-2 w-[17rem] sm:absolute sm:-bottom-12 sm:right-6 sm:mt-0 sm:w-[19rem] lg:-bottom-14 lg:-right-6" />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-20">
        <h2 data-anim="rise" className="text-3xl font-semibold sm:text-4xl">{t('landing.how_title')}</h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} data-anim="step" className="relative border-t pt-6">
              {/* Hidden until the scroll motion draws it, so without motion the step looks as before. */}
              <span data-anim="step-line" aria-hidden className="absolute -top-px left-0 h-0.5 w-full origin-left bg-primary" style={{ transform: 'scaleX(0)' }} />
              <span className="font-heading text-6xl font-semibold leading-none text-primary/25">0{n}</span>
              <h3 className="mt-3 text-xl font-semibold">{t(`landing.how_${n}_title`)}</h3>
              <p className="mt-2 text-muted-foreground">{t(`landing.how_${n}_body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Three tiers */}
      <section className="bg-secondary/60 py-20">
        <div className="container-page">
          <div data-anim="rise" className="max-w-2xl">
            <h2 className="text-3xl font-semibold sm:text-4xl">{t('landing.tiers_title')}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t('landing.tiers_sub')}</p>
          </div>
          {/* The same real search as the hero receipt, so each tier shows its dish and price. */}
          <p data-anim="rise" className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {t('landing.receipt_head')}
            <PriceLabel source="posokanei" />
          </p>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {COST_TIERS.map((tier, i) => (
              // The wrapper is what gets dealt out on scroll; the card inside keeps its hover lift.
              <div key={tier} data-anim="deal" style={{ transform: `rotate(${[-1.2, 0.6, -0.4][i]}deg)` }}>
                <figure className="lift h-full overflow-hidden rounded-3xl bg-card shadow-[0_24px_48px_-32px_oklch(0.3_0.05_40/0.45)]">
                  <div className="relative">
                    <img src={TIER_IMG[tier]} alt={t(`landing.${RECEIPT[i].key}`)} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    <TierBadge tier={tier} className="absolute left-3 top-3" />
                  </div>
                  <figcaption className="p-5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-lg font-semibold">{t(`tiers.${tier}`)}</p>
                      <p data-count={RECEIPT[i].total} className="font-heading text-2xl font-semibold tabular-nums text-primary">{eur(RECEIPT[i].total)}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">{t(`tiers.${tier}_desc`)}</p>
                    <p className="mt-4 border-t border-dashed pt-3 text-sm font-medium">{t(`landing.${RECEIPT[i].key}`)}</p>
                  </figcaption>
                </figure>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features: two big ones with pictures, four small ones */}
      <section className="container-page py-20">
        <h2 data-anim="rise" className="text-3xl font-semibold sm:text-4xl">{t('landing.features_title')}</h2>
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <BigFeature img="/img/bag.webp" kicker={t('landing.stores_kicker')} title={t('landing.feat_compare_title')} body={t('landing.feat_compare_body')} icon={<Store className="size-5" />} />
          <BigFeature img="/img/cook.webp" kicker={t('landing.cook_kicker')} title={t('landing.feat_cook_title')} body={t('landing.feat_cook_body')} icon={<ChefHat className="size-5" />} />
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <SmallFeature icon={<BadgeEuro className="size-5" />} title={t('landing.feat_prices_title')} body={t('landing.feat_prices_body')} />
          <SmallFeature icon={<Scale className="size-5" />} title={t('landing.feat_budget_title')} body={t('landing.feat_budget_body')} />
          <SmallFeature icon={<Refrigerator className="size-5" />} title={t('landing.feat_have_title')} body={t('landing.feat_have_body')} to="/cook-with" />
          <SmallFeature icon={<CalendarDays className="size-5" />} title={t('landing.feat_plan_title')} body={t('landing.feat_plan_body')} to="/planner" />
        </div>
      </section>

      {/* Demo recipes, only if some exist */}
      {!!demo.data?.length && (
        <section className="container-page pb-20">
          <div data-anim="rise">
            <h2 className="text-3xl font-semibold sm:text-4xl">{t('landing.demo_title')}</h2>
            <p className="mt-2 text-muted-foreground">{t('landing.demo_sub')}</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {demo.data.slice(0, 3).map((r) => (
              <div key={r.id} data-anim="rise">
                <RecipeCard recipe={r} extra={<CardActions recipe={r} />} className="h-full" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container-page pb-24">
        <div data-anim="cta" className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-14 text-primary-foreground sm:px-14">
          <div data-anim="float" className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-white/10" />
          <div data-anim="float" className="pointer-events-none absolute -bottom-32 right-32 size-64 rounded-full bg-white/5" />
          <div className="relative max-w-xl">
            <h2 className="text-3xl font-semibold sm:text-4xl">{user ? t('landing.how_1_title') : t('landing.cta_title')}</h2>
            <p className="mt-3 text-lg text-primary-foreground/85">{user ? t('landing.hero_note') : t('landing.cta_body')}</p>
            <Button asChild size="lg" variant="secondary" className="mt-8">
              <Link to={user ? '/search' : '/auth?mode=signup'}>
                {user ? t('landing.start') : t('landing.cta_button')}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Starts once the demo recipes have settled, so every section is in place when it measures. */}
      {root && (demo.isFetched || demo.isError) && (
        <MotionSlot>
          <LandingMotion root={root} />
        </MotionSlot>
      )}
    </div>
  )
}

// Counts a price up from zero once, after `wait` ms. With reduced motion it shows the price at once.
function CountUp({ to, wait }: { to: number; wait: number }) {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [value, setValue] = useState(still ? to : 0)
  useEffect(() => {
    if (still) return
    let frame = 0
    const start = performance.now() + wait
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 900))
      setValue(to * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, wait, still])
  return <>{eur(value)}</>
}

// The signature piece: a thermal-paper receipt with the three tiers of a real search.
function Receipt({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <div data-anim="hero-receipt" className={cn('rotate-[-2.5deg] drop-shadow-[0_18px_22px_oklch(0.25_0.04_40/0.35)]', className)} aria-label={t('landing.receipt_head')}>
      {/* receipt-print feeds the paper out top first; the lines and prices follow it. */}
      <div className="receipt receipt-print bg-[oklch(0.99_0.006_85)] px-5 pb-8 pt-5 font-mono text-[12.5px] text-foreground">
        <p className="text-center text-sm font-bold uppercase tracking-[0.2em]">{APP_NAME}</p>
        <p className="mt-1 text-center text-[11px] text-muted-foreground">{t('landing.receipt_head')}</p>
        <p className="text-center text-[11px] text-muted-foreground">{t('landing.receipt_occasion')}</p>
        <div className="my-3 border-t border-dashed border-foreground/30" />
        <ul className="space-y-2.5">
          {RECEIPT.map((r, i) => (
            <li key={r.tier} className="intro flex items-baseline gap-2.5" style={delay(900 + i * 180)}>
              <TierBadge tier={r.tier} compact className="shrink-0 border-0 bg-transparent px-0 py-0 text-[12.5px]" />
              <span className="min-w-0 flex-1 leading-snug">{t(`landing.${r.key}`)}</span>
              <span className="font-semibold tabular-nums"><CountUp to={r.total} wait={1000 + i * 180} /></span>
            </li>
          ))}
        </ul>
        <div className="my-3 border-t border-dashed border-foreground/30" />
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{t('landing.receipt_foot')}</span>
        </div>
        <div className="mt-2 flex justify-start">
          <PriceLabel source="posokanei" />
        </div>
        <p className="mt-3 text-center text-[11px] uppercase tracking-[0.25em] text-muted-foreground">* {t('landing.receipt_thanks')} *</p>
      </div>
    </div>
  )
}

function BigFeature({ img, kicker, title, body, icon }: { img: string; kicker: string; title: string; body: string; icon: React.ReactNode }) {
  return (
    <article data-anim="rise" className="lift group grid overflow-hidden rounded-3xl border bg-card sm:grid-cols-[1fr_1.1fr]">
      {/* The frame clips the photo, so the photo can drift inside it on scroll. */}
      <div className="overflow-hidden">
        <img data-anim="parallax" src={img} alt="" loading="lazy" className="aspect-[4/3] h-full w-full object-cover sm:aspect-auto" />
      </div>
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">{icon}{kicker}</span>
        <h3 className="mt-3 text-2xl font-semibold">{title}</h3>
        <p className="mt-2 text-muted-foreground">{body}</p>
      </div>
    </article>
  )
}

function SmallFeature({ icon, title, body, to }: { icon: React.ReactNode; title: string; body: string; to?: string }) {
  const inner = (
    <>
      <div className="grid size-11 place-items-center rounded-2xl bg-terracotta-soft text-primary">{icon}</div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
    </>
  )
  const cls = 'lift block rounded-3xl border bg-card p-6'
  return to ? <Link to={to} data-anim="rise" className={cls}>{inner}</Link> : <div data-anim="rise" className={cls}>{inner}</div>
}
