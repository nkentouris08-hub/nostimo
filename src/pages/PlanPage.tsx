import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Dices, Repeat, ShoppingBasket, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { RequireUser } from '@/components/auth/RequireUser'
import { RecipeImage } from '@/components/recipe/RecipeImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { eur, num } from '@/lib/format'
import { dayDate, entryCost, entryKcal, poolOf, usePlan, type Plan, type PlanEntry, type PlanRecipe } from '@/lib/plans'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useSelection } from '@/state/selection'

function PlanView() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const { data: plan, isLoading } = usePlan(id)
  const [week, setWeek] = useState(0)

  if (isLoading) return <div className="container-page space-y-4 pt-10"><Skeleton className="h-10 w-72" /><Skeleton className="h-64 rounded-3xl" /></div>
  if (!plan)
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-semibold">{t('common.not_found_title')}</h1>
        <Button asChild variant="outline" className="mt-6"><Link to="/planner">{t('planner.title')}</Link></Button>
      </div>
    )

  const days = plan.period === 'monthly' ? 30 : 7
  const weeks = Math.ceil(days / 7)
  const locale = i18n.resolvedLanguage === 'en' ? 'en-IE' : 'el-GR'
  return <Inner plan={plan} week={Math.min(week, weeks - 1)} setWeek={setWeek} weeks={weeks} days={days} locale={locale} />
}

function Inner({ plan, week, setWeek, weeks, days, locale }: { plan: Plan; week: number; setWeek: (n: number) => void; weeks: number; days: number; locale: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const sel = useSelection()
  const [busy, setBusy] = useState<string | null>(null)

  const byDay = useMemo(() => {
    const m = new Map<number, PlanEntry[]>()
    for (const e of plan.entries) m.set(e.day_index, [...(m.get(e.day_index) ?? []), e])
    return m
  }, [plan.entries])
  // The plan's own recipes, grouped by kind, are what swaps draw from.
  const pool = useMemo(() => {
    const m = new Map<string, Map<string, PlanRecipe>>()
    for (const e of plan.entries) {
      const k = poolOf(e.meal_slot)
      if (!m.has(k)) m.set(k, new Map())
      m.get(k)!.set(e.recipe.id, e.recipe)
    }
    return new Map([...m].map(([k, v]) => [k, [...v.values()]]))
  }, [plan.entries])

  const inWeek = (d: number) => d >= week * 7 && d < Math.min(days, week * 7 + 7)
  const weekEntries = plan.entries.filter((e) => inWeek(e.day_index))
  const weekDays = new Set(weekEntries.map((e) => e.day_index)).size || 1
  const weekKcal = weekEntries.reduce((s, e) => s + entryKcal(e), 0)
  const weekCost = weekEntries.reduce((s, e) => s + entryCost(e), 0)
  const planCost = plan.entries.reduce((s, e) => s + entryCost(e), 0)

  const refresh = () => qc.invalidateQueries({ queryKey: ['plan', plan.id] })

  const swap = async (e: PlanEntry) => {
    const day = byDay.get(e.day_index) ?? []
    const others = day.filter((x) => x.id !== e.id)
    const room = plan.max_kcal_per_day - others.reduce((s, x) => s + entryKcal(x), 0)
    const options = (pool.get(poolOf(e.meal_slot)) ?? []).filter((r) => r.id !== e.recipe.id && !others.some((x) => x.recipe.id === r.id))
    const fitting = options.filter((r) => r.kcal * e.servings <= room)
    const pick = (fitting.length ? fitting : options)[Math.floor(Math.random() * (fitting.length || options.length))]
    if (!pick) return toast.error(t('common.error_generic'))
    setBusy(e.id)
    const { error } = await supabase.from('meal_plan_entries').update({ recipe_id: pick.id }).eq('id', e.id)
    setBusy(null)
    if (error) return toast.error(t('common.error_generic'))
    toast.success(t('planner.swapped'))
    refresh()
  }

  // Redo a day: new random picks per slot, then lighter swaps until it fits the cap.
  const regenDay = async (d: number) => {
    const day = byDay.get(d) ?? []
    const picks: PlanRecipe[] = []
    for (const e of day) {
      const opts = (pool.get(poolOf(e.meal_slot)) ?? []).filter((r) => !picks.some((p) => p.id === r.id))
      const fresh = opts.filter((r) => r.id !== e.recipe.id)
      const list = fresh.length ? fresh : opts
      picks.push(list[Math.floor(Math.random() * list.length)] ?? e.recipe)
    }
    for (let tries = 0; tries < 6 && picks.reduce((s, r) => s + r.kcal, 0) > plan.max_kcal_per_day; tries++) {
      const i = picks.reduce((a, r, j) => (r.kcal > picks[a].kcal ? j : a), 0)
      const lighter = (pool.get(poolOf(day[i].meal_slot)) ?? []).filter((r) => r.kcal < picks[i].kcal && !picks.some((p) => p.id === r.id)).sort((a, b) => b.kcal - a.kcal)[0]
      if (!lighter) break
      picks[i] = lighter
    }
    setBusy(`day-${d}`)
    const results = await Promise.all(day.map((e, i) => supabase.from('meal_plan_entries').update({ recipe_id: picks[i].id }).eq('id', e.id)))
    setBusy(null)
    if (results.some((r) => r.error)) return toast.error(t('common.error_generic'))
    toast.success(t('planner.regenerated'))
    refresh()
  }

  const sendToList = (entries: PlanEntry[]) => {
    const counts = new Map<string, { r: PlanRecipe; times: number }>()
    for (const e of entries) {
      const c = counts.get(e.recipe.id)
      counts.set(e.recipe.id, { r: e.recipe, times: (c?.times ?? 0) + e.servings })
    }
    sel.add([...counts.values()].map(({ r, times }) => ({ recipe_id: r.id, title: r.title, servings: 1, base_servings: r.servings, image_url: r.image_url, times })))
    navigate('/list')
  }

  const remove = async () => {
    if (!confirm(t('planner.delete') + '?')) return
    const { error } = await supabase.from('meal_plans').delete().eq('id', plan.id)
    if (error) return toast.error(t('common.error_generic'))
    qc.invalidateQueries({ queryKey: ['plans'] })
    toast.success(t('common.deleted'))
    navigate('/planner')
  }

  const fmtDay = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'numeric' })

  return (
    <div className="container-page pb-28 pt-4 sm:pt-8">
      <Button variant="ghost" size="sm" className="-ml-2 mb-3" asChild><Link to="/planner"><ArrowLeft />{t('planner.my_plans')}</Link></Button>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">{plan.title ?? t(`planner.${plan.period}`)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(`planner.${plan.period}`)} · {t('planner.meals_count', { count: plan.meals_per_day })} · ≤ {num(plan.max_kcal_per_day)} kcal
            {plan.diet.length > 0 && ` · ${plan.diet.map((d) => t(`diets.${d}`)).join(', ')}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {weeks > 1 && <Button variant="outline" onClick={() => sendToList(weekEntries)}><ShoppingBasket />{t('planner.to_list_week', { n: week + 1 })}</Button>}
          <Button onClick={() => sendToList(plan.entries)}><ShoppingBasket />{weeks > 1 ? t('planner.to_list_all') : t('planner.to_list')}</Button>
          <Button variant="ghost" size="icon" className="text-destructive" aria-label={t('planner.delete')} onClick={remove}><Trash2 /></Button>
        </div>
      </div>

      {weeks > 1 && (
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist">
          {Array.from({ length: weeks }, (_, w) => (
            <button key={w} role="tab" aria-selected={w === week} onClick={() => setWeek(w)}
              className={cn('shrink-0 rounded-full border px-4 py-1.5 text-sm', w === week ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}>
              {t('planner.week_n', { n: w + 1 })}
            </button>
          ))}
        </div>
      )}

      {/* Week summary */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label={t('planner.week_totals', { n: week + 1 })} value={`${num(weekKcal)} kcal`} />
        <Stat label={t('planner.daily_avg')} value={`${num(weekKcal / weekDays)} kcal`} sub={t('planner.per_day', { cost: eur(weekCost / weekDays) })} />
        <Stat
          label={t('planner.cost')}
          value={eur(weekCost)}
          sub={plan.budget ? t('planner.of_budget', { cost: eur(planCost), budget: eur(plan.budget) }) : undefined}
          warn={plan.budget != null && planCost > plan.budget}
        />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...byDay.entries()].filter(([d]) => inWeek(d)).map(([d, entries]) => {
          const kcal = entries.reduce((s, e) => s + entryKcal(e), 0)
          const over = kcal > plan.max_kcal_per_day
          return (
            <article key={d} className="rounded-3xl border bg-card p-4">
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-semibold capitalize">{fmtDay.format(dayDate(plan.start_date, d))}</h3>
                <Button variant="ghost" size="sm" disabled={busy === `day-${d}`} onClick={() => regenDay(d)}><Dices />{t('planner.regen_day')}</Button>
              </header>
              <ul className="mt-3 space-y-2">
                {entries.map((e) => (
                  <li key={e.id} className={cn('flex items-center gap-3 rounded-2xl p-1.5', busy === e.id && 'opacity-50')}>
                    <RecipeImage src={e.recipe.image_url} alt={e.recipe.title} className="size-12 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{t(`slots.${e.meal_slot}`)}</p>
                      <Link to={`/recipe/${e.recipe.id}`} className="line-clamp-1 text-sm font-medium hover:text-primary">{e.recipe.title}</Link>
                      <p className="text-xs text-muted-foreground">{num(entryKcal(e))} kcal · {eur(entryCost(e))}</p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={t('planner.swap_meal')} title={t('planner.swap_meal')} onClick={() => swap(e)} disabled={busy === e.id}><Repeat /></Button>
                  </li>
                ))}
              </ul>
              <footer className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-muted-foreground">{t('planner.day_total')}</span>
                <span className={cn('font-semibold tabular-nums', over ? 'text-destructive' : 'text-success')}>
                  {t('planner.of_cap', { kcal: num(kcal), cap: num(plan.max_kcal_per_day) })}
                </span>
              </footer>
            </article>
          )
        })}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">{t('ai.disclaimer')} {t('nutrition.estimate_note')}</p>
    </div>
  )
}

function Stat({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-3xl border bg-card p-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className={cn('mt-0.5 text-xs', warn ? 'text-destructive' : 'text-muted-foreground')}>{sub}</p>}
    </div>
  )
}

export default function PlanPage() {
  return <RequireUser><PlanView /></RequireUser>
}
