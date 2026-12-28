import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Lock, RotateCcw, SlidersHorizontal, Zap } from 'lucide-react'
import { lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MotionSlot } from '@/components/motion/MotionSlot'
import { CardActions } from '@/components/recipe/CardActions'
import { RecipeCard, RecipeCardSkeleton } from '@/components/recipe/RecipeCard'
import { countExtras, emptyExtras, FiltersPanel, type ExtraFilters } from '@/components/search/Filters'
import { SearchBar, type CoreSearch } from '@/components/search/SearchBar'
import type { SearchMotionApi } from '@/components/search/SearchMotion'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { COST_TIERS, SORTS, type Sort } from '@/config'
import { generateRecipes, useHeroImages } from '@/lib/api'
import { filtersFromParams, filtersToParams } from '@/lib/searchParams'
import { AiLimitError } from '@/lib/supabase'
import type { RecipeFull, SearchFilters } from '@/lib/types'
import { useLocalised } from '@/lib/translate'
import { useAuth } from '@/state/auth'

// The cards slide to their new places when the sort changes (GSAP Flip). See MotionSlot.
const SearchMotion = lazy(() => import('@/components/search/SearchMotion').catch(() => ({ default: () => null })))

const sorters: Record<Sort, (a: RecipeFull, b: RecipeFull) => number> = {
  cheapest: (a, b) => a.total_cost - b.total_cost,
  fastest: (a, b) => a.prep_min + a.cook_min - (b.prep_min + b.cook_min),
  best_rated: (a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0),
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
}

function extrasOf(f: SearchFilters | null): ExtraFilters {
  if (!f) return emptyExtras
  return { diets: f.diets ?? [], exclusions: f.exclusions ?? [], max_minutes: f.max_minutes ?? null, cuisine: f.cuisine ?? null, have: f.have ?? [] }
}

export default function SearchPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, openGate } = useAuth()
  const filters = useMemo(() => filtersFromParams(params), [params])
  const [sort, setSort] = useState<Sort>('cheapest')
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<ExtraFilters>(() => extrasOf(filters))

  const go = (core: CoreSearch, extras: ExtraFilters) => {
    navigate(`/search?${filtersToParams({ ...core, ...extras })}`)
  }

  const q = useQuery({
    // No language in the key: switching language translates these same three recipes instead of searching again.
    queryKey: ['generate', params.toString()],
    enabled: Boolean(filters),
    queryFn: () => generateRecipes(filters!),
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const limited = q.error instanceof AiLimitError
  useEffect(() => {
    if (limited) openGate('limit')
  }, [limited, openGate])

  const raw = useMemo(() => q.data?.recipes ?? [], [q.data])
  const { items: shown } = useLocalised(raw)
  const recipes = useMemo(() => [...shown].sort(sorters[sort]), [shown, sort])
  const ids = useMemo(() => recipes.map((r) => r.id), [recipes])
  const missingImages = recipes.some((r) => !r.image_url)
  const images = useHeroImages(missingImages ? ids : [])

  // Elapsed seconds while the AI cooks, so the wait feels finite.
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!q.isFetching) return
    setElapsed(0)
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [q.isFetching])

  const nExtras = countExtras(extrasOf(filters))
  // Set once attached; the motion waits for it (see Landing.tsx for why a ref is not enough).
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const motion = useRef<SearchMotionApi | null>(null)

  return (
    <div ref={setRoot} className="container-page pb-24 pt-6 sm:pt-10">
      <SearchBar key={params.toString()} size="md" initial={filters ?? undefined} busy={q.isFetching} onSubmit={(core) => go(core, extrasOf(filters))} />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setDraft(extrasOf(filters))
            setOpen(true)
          }}
        >
          <SlidersHorizontal />
          {t('search.more_filters')}
          {nExtras > 0 && <span className="ml-0.5 grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{nExtras}</span>}
        </Button>
        {recipes.length > 1 && (
          <Select
            value={sort}
            onValueChange={(v) => {
              motion.current?.beforeSort() // so the cards can slide from where they were
              setSort(v as Sort)
            }}
          >
            <SelectTrigger size="sm" className="rounded-full" aria-label={t('sorts.label')}>
              <span className="text-muted-foreground">{t('sorts.label')}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((s) => <SelectItem key={s} value={s}>{t(`sorts.${s}`)}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {q.data?.cached && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Zap className="size-3.5" />{t('search.cached')}</span>
        )}
      </div>

      {!filters && (
        <Empty title={t('search.empty_title')} body={t('search.empty_body')} />
      )}

      {filters && (q.isFetching || q.data) && (
        <header className="intro mt-10">
          <h1 className="text-3xl font-semibold sm:text-4xl">
            {filters.dish ? t('search.results_title_dish', { dish: filters.dish.charAt(0).toLocaleUpperCase() + filters.dish.slice(1) }) : t('search.results_title')}
          </h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {t('search.results_sub', { budget: filters.budget, people: t('common.people', { count: filters.people }), occasion: t(`occasions.${filters.occasion}`).toLowerCase() })}
          </p>
        </header>
      )}

      {q.isFetching && (
        <>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" /><span className="relative inline-flex size-2.5 rounded-full bg-primary" /></span>
            {t('search.generating')} <span className="tabular-nums">{elapsed}s</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t('search.generating_sub')}</p>
          {/* Every search returns one recipe per tier, cheapest first, so each card already shows its tier. */}
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {COST_TIERS.map((tier, i) => (
              <div key={tier} className="bob" style={{ '--d': i * 260 } as CSSProperties}>
                <RecipeCardSkeleton tier={tier} />
              </div>
            ))}
          </div>
        </>
      )}

      {!q.isFetching && limited && (
        <Empty
          icon={<Lock className="size-5" />}
          title={t('gate.limit_title')}
          body={t('gate.limit_body')}
          action={!user && <Button onClick={() => navigate(`/auth?mode=signup&next=${encodeURIComponent(`/search?${params}`)}`)}>{t('gate.cta')}</Button>}
        />
      )}

      {!q.isFetching && q.isError && !limited && (
        <Empty
          icon={<CircleAlert className="size-5" />}
          title={t('search.error_title')}
          body={t('search.error_body')}
          action={<Button variant="outline" onClick={() => q.refetch()}><RotateCcw />{t('common.retry')}</Button>}
        />
      )}

      {!q.isFetching && q.data && filters && (
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {recipes.map((r) => {
            const url = images.data?.[r.id] ?? r.image_url
            return (
              <RecipeCard
                key={r.id}
                recipe={r}
                budget={filters.budget}
                imageUrl={url}
                imagePending={!url && Date.now() - q.dataUpdatedAt < 95_000}
                extra={<CardActions recipe={r} imageUrl={url} />}
              />
            )
          })}
        </div>
      )}

      {q.data && <p className="mt-8 text-xs text-muted-foreground">{t('ai.disclaimer')} {t('price.prorated')}</p>}

      {root && filters && (
        <MotionSlot>
          <SearchMotion root={root} reveal={q.data ? q.dataUpdatedAt : 0} order={ids.join()} apiRef={motion} />
        </MotionSlot>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t('search.filters')}</SheetTitle>
            <SheetDescription className="sr-only">{t('search.more_filters')}</SheetDescription>
          </SheetHeader>
          <div className="px-4">
            <FiltersPanel value={draft} onChange={setDraft} />
          </div>
          <SheetFooter className="flex-row gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setDraft(emptyExtras)}>{t('common.clear')}</Button>
            <Button
              className="flex-1"
              disabled={!filters}
              onClick={() => {
                setOpen(false)
                if (filters) go(filters, draft)
              }}
            >
              {t('common.apply')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Empty({ title, body, icon, action }: { title: string; body: string; icon?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
      {icon && <div className="mb-4 grid size-12 place-items-center rounded-full bg-terracotta-soft text-primary">{icon}</div>}
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-muted-foreground">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
