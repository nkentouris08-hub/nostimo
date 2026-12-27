import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, ImageOff, List, PartyPopper, Timer, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { stepImage, useRecipe } from '@/lib/api'
import { qty } from '@/lib/format'
import type { RecipeFull, RecipeStep } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useSelection } from '@/state/selection'

type ImgState = { url?: string; status: 'idle' | 'loading' | 'ready' | 'failed' }

// Cooking times named in a step ("5 λεπτά", "4-5 minutes", "1 ώρα", "30 sec"), in seconds, at most
// two per step. A range gives its lower end: the timer rings when it is first worth checking.
// The unit must end the word, so "2 minced" is not two minutes.
const TIME = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|έως|ως|to)\s*\d+(?:[.,]\d+)?)?\s*(ώρ\p{L}*|hours?|hrs?|λεπτ\p{L}*|min(?:ute)?s?|δευτερ\p{L}*|sec(?:ond)?s?)(?!\p{L})/giu
function timesIn(text: string): number[] {
  const out: number[] = []
  for (const m of text.matchAll(TIME)) {
    const n = Number(m[1].replace(',', '.'))
    const unit = m[2].toLowerCase()
    const secs = Math.round(n * (/^(ώρ|hour|hr)/.test(unit) ? 3600 : /^(λεπτ|min)/.test(unit) ? 60 : 1))
    if (secs >= 10 && secs <= 6 * 3600 && !out.includes(secs)) out.push(secs)
  }
  return out.slice(0, 2)
}
const length = (secs: number) => (secs % 60 === 0 ? `${secs / 60}′` : secs < 60 ? `${secs}″` : `${Math.floor(secs / 60)}′ ${secs % 60}″`)
const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`

type Countdown = { id: number; step: number; total: number; endsAt: number; done: boolean }

// Three short beeps when a timer ends. Best effort: some browsers block sound.
function beep() {
  try {
    const ctx = new AudioContext()
    for (const at of [0, 0.35, 0.7]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at)
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25)
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + at)
      osc.stop(ctx.currentTime + at + 0.3)
    }
    setTimeout(() => void ctx.close(), 1500)
  } catch {
    /* no sound, the toast and the tray still show it */
  }
}

// Confetti from the "done" icon, fanned upwards so it never crosses the words under it.
// Fixed angles and distances, brand and chart colours.
const BURST = Array.from({ length: 18 }, (_, n) => {
  const a = Math.PI * (1.05 + (n / 17) * 0.9)
  const r = 58 + (n % 3) * 16
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r), c: ['var(--primary)', '#d99a00', '#2f6fb3', 'var(--success)'][n % 4], d: (n % 3) * 60 }
})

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
  const [dir, setDir] = useState<1 | -1>(1) // which way the last step change went, for the slide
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

  const next = useCallback(() => {
    setDir(1)
    if (i < steps.length - 1) setI(i + 1)
    else setDone(true)
  }, [i, steps.length])
  const prev = useCallback(() => {
    setDir(-1)
    if (done) setDone(false)
    else if (i > 0) setI(i - 1)
  }, [i, done])

  // Timers started from a step keep running while you move between steps.
  const [timers, setTimers] = useState<Countdown[]>([])
  const [now, setNow] = useState(0)
  const startTimer = (step: number, total: number) => {
    const at = Date.now()
    setNow(at)
    setTimers((ts) => [...ts, { id: at, step, total, endsAt: at + total * 1000, done: false }])
  }
  const stopTimer = (id: number) => setTimers((ts) => ts.filter((x) => x.id !== id))
  useEffect(() => {
    if (!timers.some((x) => !x.done)) return
    const tick = setInterval(() => {
      const at = Date.now()
      setNow(at)
      const ended = timers.filter((x) => !x.done && x.endsAt <= at)
      if (!ended.length) return
      setTimers((ts) => ts.map((x) => (ended.some((e) => e.id === x.id) ? { ...x, done: true } : x)))
      beep()
      navigator.vibrate?.([200, 100, 200])
      for (const e of ended) toast.success(t('cook.timer_done', { n: e.step }))
    }, 250)
    return () => clearInterval(tick)
  }, [timers, t])
  const stepTimes = useMemo(() => steps.map((s) => timesIn(s.text)), [steps])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An open panel owns the keys (Escape closes it, not cook mode). Alt+Left is the browser's Back.
      if (showIng || document.querySelector('[role="dialog"]') || e.altKey || e.ctrlKey || e.metaKey) return
      // Space on a focused button presses that button; it mustn't also turn the page.
      if (e.key === ' ' && (e.target as Element | null)?.closest?.('button, a, input, textarea, [role="button"]')) return
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') navigate(`/recipe/${recipe.id}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, navigate, recipe.id, showIng])

  // Swipe left / right to turn the page: a finger, a mouse drag, or two fingers on a trackpad.
  // Mostly sideways only, so scrolling a long step never turns it; never while the ingredients are open.
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const turn = (dx: number, dy: number) => {
    swipe.current = null
    if (showIng || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return false
    ;(dx < 0 ? next : prev)()
    return true
  }
  // Kept outside the effect: turning the page re-runs it, and the gesture must not start over.
  const wheel = useRef({ sum: 0, used: false, quiet: 0 })
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || showIng || document.querySelector('[role="dialog"]')) return
      e.preventDefault() // the browser's own two-finger Back gesture would leave cook mode
      // One page per gesture: the trackpad keeps sending events while it coasts, so wait for quiet.
      const g = wheel.current
      window.clearTimeout(g.quiet)
      g.quiet = window.setTimeout(() => ((g.sum = 0), (g.used = false)), 250)
      if (g.used) return
      g.sum += e.deltaX
      if (Math.abs(g.sum) > 120) {
        g.used = true
        ;(g.sum > 0 ? next : prev)()
      }
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [next, prev, showIng])
  const step = steps[i]
  const img = step ? imgs[step.id] : undefined

  return (
    <div
      className="flex min-h-dvh flex-col overflow-x-clip bg-background"
      onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => swipe.current && turn(e.changedTouches[0].clientX - swipe.current.x, e.changedTouches[0].clientY - swipe.current.y)}
      onPointerDown={(e) => {
        // Mouse only (touch is handled above), and not when pressing a button or link.
        if (e.pointerType === 'mouse' && e.button === 0 && !(e.target as Element).closest('button, a, input, [role="dialog"]')) swipe.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse' || !swipe.current) return
        if (turn(e.clientX - swipe.current.x, e.clientY - swipe.current.y)) window.getSelection()?.removeAllRanges() // the drag selected text on the way
      }}
    >
      <header className="container-page flex items-center gap-3 py-3">
        <Button variant="ghost" size="icon" asChild aria-label={t('cook.exit')}>
          <Link to={`/recipe/${recipe.id}`}><X /></Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{recipe.title}</p>
          {/* One segment per step, filled up to the step you are on. */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={done ? steps.length : i + 1}
            aria-label={t('cook.step_of', { n: Math.min(i + 1, steps.length), total: steps.length })}
            className="mt-1.5 flex gap-1"
          >
            {steps.map((s, n) => (
              <span key={s.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <span className={cn('block h-full origin-left rounded-full bg-primary transition-transform duration-500 ease-out', done || n <= i ? 'scale-x-100' : 'scale-x-0')} />
              </span>
            ))}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowIng(true)}><List />{t('recipe.ingredients')}</Button>
      </header>

      {timers.length > 0 && (
        <ul className="container-page flex flex-wrap gap-2 pb-1" aria-label={t('cook.timers')}>
          {timers.map((x) => {
            const left = x.done ? 0 : Math.max(0, Math.ceil((x.endsAt - now) / 1000))
            return (
              <li key={x.id} className={cn('flex items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-1.5 text-sm shadow-sm', x.done && 'border-success/60 bg-success/10 text-success motion-safe:animate-pulse')}>
                <Ring part={x.done ? 0 : left / x.total} />
                <span className="font-semibold tabular-nums" aria-live={x.done ? 'assertive' : 'off'}>{x.done ? t('cook.timer_ready') : clock(left)}</span>
                <span className="text-xs text-muted-foreground">{t('cook.timer_step', { n: x.step })}</span>
                <button type="button" onClick={() => stopTimer(x.id)} className="grid size-6 place-items-center rounded-full hover:bg-muted" aria-label={t('cook.timer_stop')}>
                  <X className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <main className="container-page flex flex-1 flex-col items-center justify-center py-4">
        {done ? (
          <div className="intro max-w-md text-center">
            <div className="relative mx-auto grid size-16 place-items-center rounded-full bg-terracotta-soft text-primary">
              <PartyPopper className="size-7" />
              {BURST.map((b, n) => (
                <span key={n} aria-hidden className="burst absolute left-1/2 top-1/2 size-2 rounded-full" style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, background: b.c, animationDelay: `${b.d}ms` } as CSSProperties} />
              ))}
            </div>
            <h1 className="mt-5 text-3xl font-semibold">{t('cook.done_title')}</h1>
            <p className="mt-2 text-muted-foreground">{t('cook.done_body')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button asChild><Link to="/search">{t('nav.search')}</Link></Button>
              <Button asChild variant="outline"><Link to={`/recipe/${recipe.id}`}>{t('common.back')}</Link></Button>
            </div>
          </div>
        ) : (
          step && (
            // Slides in from the side you are heading to; the words follow a beat later.
            <div key={step.id} className={cn('grid w-full max-w-5xl items-center gap-6 md:grid-cols-2 md:gap-10', dir > 0 ? 'step-next' : 'step-prev')}>
              <StepPicture state={img} alt={step.text} />
              <div className="step-text">
                <p className="text-sm font-medium text-primary">{t('cook.step_of', { n: i + 1, total: steps.length })}</p>
                <p className="mt-3 text-pretty text-2xl leading-snug sm:text-[1.7rem]">{step.text}</p>
                {stepTimes[i].length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {stepTimes[i].map((secs) => (
                      <Button key={secs} variant="outline" onClick={() => startTimer(i + 1, secs)}>
                        <Timer />
                        {t('cook.timer_start', { time: length(secs) })}
                      </Button>
                    ))}
                  </div>
                )}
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

// How much of a timer is left, as a ring that empties.
function Ring({ part }: { part: number }) {
  const c = 2 * Math.PI * 10
  return (
    <svg viewBox="0 0 28 28" className="size-7 -rotate-90" aria-hidden>
      <circle cx="14" cy="14" r="10" fill="none" strokeWidth="3" className="stroke-muted" />
      <circle cx="14" cy="14" r="10" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-linear" strokeDasharray={c} strokeDashoffset={c * (1 - part)} />
    </svg>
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
