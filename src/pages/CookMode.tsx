import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, ImageOff, List, PartyPopper, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { stepImage, useRecipe } from '@/lib/api'
import { qty } from '@/lib/format'
import type { RecipeFull, RecipeStep } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useSelection } from '@/state/selection'

type ImgState = { url?: string; status: 'idle' | 'loading' | 'ready' | 'failed' }

export default function CookMode() {
  const { id } = useParams()
  const { t } = useTranslation()
  const { data: recipe, isLoading } = useRecipe(id)
  if (isLoading) return <div className="grid min-h-dvh place-items-center"><Skeleton className="h-64 w-80 rounded-3xl" /></div>
  if (!recipe)
    return (
      <div className="grid min-h-dvh place-items-center text-center">
        <div>
          <p className="text-xl font-semibold">{t('recipe.not_found')}</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/">{t('common.go_home')}</Link></Button>
        </div>
      </div>
    )
  return <Cook recipe={recipe} />
}

// Step images are drawn the first time anyone opens a step, then cached on the step for everyone.
function useStepImages(steps: RecipeStep[]) {
  const qc = useQueryClient()
  const [imgs, setImgs] = useState<Record<string, ImgState>>(() =>
    Object.fromEntries(steps.map((s) => [s.id, s.image_url ? { url: s.image_url, status: 'ready' } : { status: 'idle' }])),
  )
  const started = useRef(new Set<string>())

  const ensure = useCallback(
    async (step: RecipeStep | undefined) => {
      if (!step || started.current.has(step.id) || step.image_url) return
      started.current.add(step.id)
      setImgs((m) => ({ ...m, [step.id]: { status: 'loading' } }))
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          const r = await stepImage(step.id)
          if (r.status === 'ready' && r.image_url) {
            setImgs((m) => ({ ...m, [step.id]: { url: r.image_url, status: 'ready' } }))
            qc.invalidateQueries({ queryKey: ['recipe'] })
            return
          }
          if (r.status === 'failed') break
        } catch {
          break
        }
        await new Promise((res) => setTimeout(res, 4000))
      }
      setImgs((m) => ({ ...m, [step.id]: { status: 'failed' } }))
    },
    [qc],
  )
  return { imgs, ensure }
}

function Cook({ recipe }: { recipe: RecipeFull }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const sel = useSelection()
  const steps = recipe.recipe_steps
  const [i, setI] = useState(0)
  const [done, setDone] = useState(false)
  const [showIng, setShowIng] = useState(false)
  const { imgs, ensure } = useStepImages(steps)
  const servings = sel.items.find((x) => x.recipe_id === recipe.id)?.servings ?? recipe.servings
  const factor = servings / recipe.servings

  // Current step first, then the next one in the background.
  useEffect(() => {
    void ensure(steps[i]).then(() => ensure(steps[i + 1]))
  }, [i, steps, ensure])

  // Keep the screen awake while cooking, where supported.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      void lock?.release()
    }
  }, [])

  const next = useCallback(() => (i < steps.length - 1 ? setI(i + 1) : setDone(true)), [i, steps.length])
  const prev = useCallback(() => {
    if (done) setDone(false)
    else if (i > 0) setI(i - 1)
  }, [i, done])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') navigate(`/recipe/${recipe.id}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, navigate, recipe.id])

  // Swipe left / right on touch screens.
  const touchX = useRef<number | null>(null)
  const step = steps[i]
  const img = step ? imgs[step.id] : undefined

  return (
    <div
      className="flex min-h-dvh flex-col bg-background"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 60) (dx < 0 ? next : prev)()
        touchX.current = null
      }}
    >
      <header className="container-page flex items-center gap-3 py-3">
        <Button variant="ghost" size="icon" asChild aria-label={t('cook.exit')}>
          <Link to={`/recipe/${recipe.id}`}><X /></Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{recipe.title}</p>
          <Progress value={done ? 100 : ((i + 1) / steps.length) * 100} className="mt-1.5 h-1.5" />
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowIng(true)}><List />{t('recipe.ingredients')}</Button>
      </header>

      <main className="container-page flex flex-1 flex-col items-center justify-center py-4">
        {done ? (
          <div className="max-w-md text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-terracotta-soft text-primary"><PartyPopper className="size-7" /></div>
            <h1 className="mt-5 text-3xl font-semibold">{t('cook.done_title')}</h1>
            <p className="mt-2 text-muted-foreground">{t('cook.done_body')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button asChild><Link to="/search">{t('nav.search')}</Link></Button>
              <Button asChild variant="outline"><Link to={`/recipe/${recipe.id}`}>{t('common.back')}</Link></Button>
            </div>
          </div>
        ) : (
          step && (
            <div key={step.id} className="grid w-full max-w-5xl items-center gap-6 animate-in fade-in slide-in-from-right-4 duration-300 md:grid-cols-2 md:gap-10">
              <StepPicture state={img} alt={step.text} />
              <div>
                <p className="text-sm font-medium text-primary">{t('cook.step_of', { n: i + 1, total: steps.length })}</p>
                <p className="mt-3 text-pretty text-2xl leading-snug sm:text-[1.7rem]">{step.text}</p>
              </div>
            </div>
          )
        )}
      </main>

      <footer className="container-page flex items-center gap-3 pb-6 pt-2">
        <Button variant="outline" size="lg" onClick={prev} disabled={i === 0 && !done} className="flex-1 sm:flex-none">
          <ArrowLeft />{t('common.back')}
        </Button>
        <div className="hidden flex-1 justify-center gap-1.5 sm:flex" aria-hidden>
          {steps.map((s, n) => (
            <span key={s.id} className={cn('h-1.5 rounded-full transition-all', n === i && !done ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/30')} />
          ))}
        </div>
        {!done && (
          <Button size="lg" onClick={next} className="flex-1 sm:flex-none">
            {i === steps.length - 1 ? <>{t('cook.finish')}<Check /></> : <>{t('common.next')}<ArrowRight /></>}
          </Button>
        )}
      </footer>

      <Sheet open={showIng} onOpenChange={setShowIng}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-sm">
          <SheetHeader>
            <SheetTitle>{t('recipe.ingredients')}</SheetTitle>
            <SheetDescription>{t('common.servings', { count: servings })}</SheetDescription>
          </SheetHeader>
          <ul className="divide-y px-4">
            {recipe.recipe_ingredients.map((l) => (
              <li key={l.id} className="flex gap-3 py-2.5 text-sm">
                <span className="w-20 shrink-0 font-medium tabular-nums text-muted-foreground">{qty(l.quantity * factor, l.unit)}</span>
                <span>{l.name}</span>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function StepPicture({ state, alt }: { state?: ImgState; alt: string }) {
  const { t } = useTranslation()
  const [loaded, setLoaded] = useState(false)
  if (state?.status === 'ready' && state.url)
    return (
      <div className="relative aspect-square w-full overflow-hidden rounded-[1.75rem] bg-muted md:aspect-[4/3.4]">
        {!loaded && <Skeleton className="absolute inset-0" />}
        <img src={state.url} alt={alt} onLoad={() => setLoaded(true)} className={cn('size-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')} />
      </div>
    )
  if (state?.status === 'failed')
    return (
      <div className="grid aspect-[4/3] w-full place-items-center rounded-[1.75rem] bg-terracotta-soft text-primary/60">
        <span className="flex flex-col items-center gap-2 text-sm"><ImageOff className="size-8" />{t('cook.image_failed')}</span>
      </div>
    )
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[1.75rem] md:aspect-[4/3.4]">
      <Skeleton className="absolute inset-0" />
      <span className="absolute inset-x-0 bottom-4 text-center text-sm text-muted-foreground">{t('cook.generating_image')}</span>
    </div>
  )
}
