import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, CalendarDays, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { RequireUser } from '@/components/auth/RequireUser'
import { ChipInput } from '@/components/search/ChipInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { DIETS, MEAL_SLOTS } from '@/config'
import i18n from '@/i18n'
import { shortDate } from '@/lib/format'
import { planTitle, useMyPlans } from '@/lib/plans'
import { AiLimitError, callFunction } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'

const today = () => new Date().toISOString().slice(0, 10)

function Planner() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, openGate } = useAuth()
  const plans = useMyPlans(user?.id)
  const [step, setStep] = useState(0)
  // Which way the last step change went, so the new step slides in from that side (as in cook mode).
  // 0 on first load: nothing slides when the page opens.
  const [dir, setDir] = useState(0)
  const go = (n: number) => {
    setDir(n > step ? 1 : -1)
    setStep(n)
  }
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly')
  const [meals, setMeals] = useState(3)
  const [mind, setMind] = useState('')
  const [kcal, setKcal] = useState(2000)
  const [diets, setDiets] = useState<string[]>([])
  const [avoid, setAvoid] = useState<string[]>([])
  const [budget, setBudget] = useState('')
  const [start, setStart] = useState(today())
  const days = period === 'monthly' ? 30 : 7

  const gen = useMutation({
    mutationFn: () =>
      callFunction<{ plan_id: string }>('generate-plan', {
        lang: i18n.resolvedLanguage === 'en' ? 'en' : 'el',
        period,
        meals_per_day: meals,
        max_kcal_per_day: kcal,
        in_mind: mind,
        diets,
        exclusions: avoid,
        budget: Number(budget.replace(',', '.')) || null,
        start_date: start,
      }),
    onSuccess: (r) => {
      toast.success(t('planner.saved'))
      navigate(`/planner/${r.plan_id}`)
    },
    onError: (e) => (e instanceof AiLimitError ? openGate('limit') : toast.error(t('common.error_generic'))),
  })

  // Elapsed seconds while it plans.
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!gen.isPending) return
    setElapsed(0)
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [gen.isPending])

  const steps = [
    {
      title: t('planner.w_period'),
      body: (
        <div className="grid gap-3 sm:grid-cols-2">
          {(['weekly', 'monthly'] as const).map((p) => (
            <Choice key={p} on={period === p} onClick={() => setPeriod(p)} title={t(`planner.${p}`)} />
          ))}
        </div>
      ),
    },
    {
      title: t('planner.w_meals'),
      body: (
        <div className="grid gap-2 sm:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <Choice key={n} on={meals === n} onClick={() => setMeals(n)} title={String(n)} sub={MEAL_SLOTS.slice(0, 5).filter((_, i) => [[2], [1, 2], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4]][n - 1].includes(i)).map((s) => t(`slots.${s}`)).join(', ')} />
          ))}
        </div>
      ),
    },
    {
      title: t('planner.w_mind'),
      body: <Textarea value={mind} onChange={(e) => setMind(e.target.value.slice(0, 200))} placeholder={t('planner.w_mind_placeholder')} className="min-h-28 rounded-2xl text-base" />,
    },
    {
      title: t('planner.w_kcal'),
      body: (
        <div>
          <p className="text-4xl font-semibold tabular-nums">{kcal} <span className="text-lg font-normal text-muted-foreground">kcal</span></p>
          <Slider value={[kcal]} min={1200} max={3500} step={50} onValueChange={([v]) => setKcal(v)} className="mt-6" aria-label={t('planner.w_kcal')} />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>1200</span><span>3500</span></div>
        </div>
      ),
    },
    {
      title: t('planner.w_extra'),
      body: (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {DIETS.map((d) => (
              <button key={d} type="button" aria-pressed={diets.includes(d)} onClick={() => setDiets((c) => (c.includes(d) ? c.filter((x) => x !== d) : [...c, d]))}
                className={cn('rounded-full border px-3 py-1.5 text-sm', diets.includes(d) ? 'border-primary bg-terracotta-soft text-primary' : 'hover:bg-accent')}>
                {t(`diets.${d}`)}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label>{t('search.allergies')}</Label>
            <ChipInput value={avoid} onChange={setAvoid} placeholder={t('search.allergies_placeholder')} label={t('search.allergies')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pb">{t('planner.budget_period')}</Label>
              <Input id="pb" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="€" className="h-11 rounded-2xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sd">{t('planner.start_date')}</Label>
              <Input id="sd" type="date" value={start} min={today()} onChange={(e) => setStart(e.target.value)} className="h-11 rounded-2xl" />
            </div>
          </div>
        </div>
      ),
    },
  ]

  if (gen.isPending)
    return (
      <div className="container-page flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center">
        <div className="grid size-16 animate-pulse place-items-center rounded-full bg-terracotta-soft text-primary"><CalendarDays className="size-7" /></div>
        <h1 className="mt-5 text-2xl font-semibold">{t('planner.generating', { days })}</h1>
        <p className="mt-2 text-muted-foreground">{t('planner.generating_sub')}</p>
        <p className="mt-4 text-sm tabular-nums text-muted-foreground">{elapsed}s</p>
      </div>
    )

  return (
    <div className="container-page max-w-3xl pb-28 pt-6 sm:pt-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t('planner.title')}</h1>
      <p className="mt-2 text-lg text-muted-foreground">{t('planner.sub')}</p>

      <section className="mt-8 overflow-x-clip rounded-3xl border bg-card p-6">
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((_, i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-muted')} />)}
        </div>
        <div key={step} className={dir > 0 ? 'step-next' : dir < 0 ? 'step-prev' : undefined}>
          <h2 className="mt-6 text-xl font-semibold">{steps[step].title}</h2>
          <div className="mt-5">{steps[step].body}</div>
        </div>
        <div className="mt-8 flex justify-between gap-2">
          <Button variant="outline" size="lg" disabled={step === 0} onClick={() => go(step - 1)}><ArrowLeft />{t('common.back')}</Button>
          {step < steps.length - 1 ? (
            <Button size="lg" onClick={() => go(step + 1)}>{t('common.next')}<ArrowRight /></Button>
          ) : (
            <Button size="lg" onClick={() => gen.mutate()}><Sparkles />{t('planner.generate')}</Button>
          )}
        </div>
      </section>

      {!!plans.data?.length && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">{t('planner.my_plans')}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {plans.data.map((p) => (
              <li key={p.id}>
                <Link to={`/planner/${p.id}`} className="lift block rounded-2xl border bg-card px-4 py-3">
                  <p className="font-medium">{planTitle(p)}</p>
                  <p className="text-xs text-muted-foreground">
                    {t(`planner.${p.period}`)} · {t('planner.meals_count', { count: p.meals_per_day })} · ≤ {p.max_kcal_per_day} kcal · {shortDate(p.start_date)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Choice({ on, onClick, title, sub }: { on: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn('rounded-2xl border p-4 text-left transition-colors', on ? 'border-primary bg-terracotta-soft/50 ring-1 ring-primary' : 'hover:bg-accent')}>
      <span className="block text-lg font-semibold">{title}</span>
      {sub && <span className="mt-1 block text-[11px] leading-tight text-muted-foreground">{sub}</span>}
    </button>
  )
}

export default function PlannerPage() {
  return <RequireUser><Planner /></RequireUser>
}
