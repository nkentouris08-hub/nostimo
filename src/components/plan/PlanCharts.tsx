import { BarChart3, Table2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Area, Bar, CartesianGrid, Cell as CellFill, ComposedChart, LabelList, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MEAL_SLOTS } from '@/config'
import { eur, num } from '@/lib/format'
import { dayDate, entryCost, entryKcal, type Plan } from '@/lib/plans'
import { cn } from '@/lib/utils'

// Charts for a whole plan (a week or a month): calories, cost with its trend, running spend against the budget,
// macros per day and where the money goes by meal. One hue for single series; protein / carbs / fat get three
// validated categorical colours (dataviz validator: CVD and normal-vision separation pass; yellow below 3:1 on
// white, so the legend and the table view carry the identity too).

const C = {
  accent: 'oklch(0.6 0.135 40)', // brand terracotta, the single-series hue
  grid: '#ececec',
  text: '#666666',
  over: '#dc3c3d', // status: critical, shown with its own label
  protein: '#c2603d',
  carbs: '#2f6fb3',
  fat: '#d99a00',
}
// Round an axis top up to a clean figure (5, 10 or 20 steps) so ticks read 0 / 15 / 30 / 45 / 60.
const niceCeil = (v: number) => { const step = v > 200 ? 50 : v > 100 ? 20 : v > 40 ? 10 : 5; return Math.ceil(v / step) * step }

type View = 'kcal' | 'cost' | 'cumulative' | 'macros' | 'meals'
const VIEWS: View[] = ['kcal', 'cost', 'cumulative', 'macros', 'meals']

interface MealRow {
  slot: string
  name: string
  cost: number
  share: number
}

interface Day {
  i: number
  label: string
  long: string
  kcal: number
  cost: number
  cum: number
  protein: number
  carbs: number
  fat: number
  avg7: number | null
  trend: number
  over: boolean
}

export default function PlanCharts({ plan, locale }: { plan: Plan; locale: string }) {
  const { t } = useTranslation()
  const [view, setView] = useState<View>('kcal')
  const [table, setTable] = useState(false)
  // The chart draws itself the first time it scrolls into view (bars grow, lines run left to
  // right), and again whenever you switch to another view. Reduced motion: drawn at once.
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [seen, setSeen] = useState(() => still || typeof IntersectionObserver === 'undefined')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (seen || !el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      setSeen(true)
      io.disconnect()
    }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, table])
  const anim = { isAnimationActive: !still, animationDuration: 800, animationEasing: 'ease-out' as const }
  const monthly = plan.period === 'monthly'

  const days = useMemo<Day[]>(() => {
    const short = new Intl.DateTimeFormat(locale, monthly ? { day: 'numeric', month: 'numeric' } : { weekday: 'short' })
    const long = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'numeric' })
    const n = Math.max(0, ...plan.entries.map((e) => e.day_index)) + 1
    const rows = Array.from({ length: n }, (_, i) => {
      const es = plan.entries.filter((e) => e.day_index === i)
      const date = dayDate(plan.start_date, i)
      return {
        i,
        label: short.format(date),
        long: long.format(date),
        kcal: Math.round(es.reduce((s, e) => s + entryKcal(e), 0)),
        cost: Math.round(es.reduce((s, e) => s + entryCost(e), 0) * 100) / 100,
        protein: Math.round(es.reduce((s, e) => s + (e.recipe.protein_g ?? 0) * 4 * e.servings, 0)),
        carbs: Math.round(es.reduce((s, e) => s + (e.recipe.carbs_g ?? 0) * 4 * e.servings, 0)),
        fat: Math.round(es.reduce((s, e) => s + (e.recipe.fat_g ?? 0) * 9 * e.servings, 0)),
      }
    })
    // Least-squares line through the daily cost: is spending drifting up or down?
    const mx = (n - 1) / 2
    const my = rows.reduce((s, r) => s + r.cost, 0) / (n || 1)
    const sxy = rows.reduce((s, r) => s + (r.i - mx) * (r.cost - my), 0)
    const sxx = rows.reduce((s, r) => s + (r.i - mx) ** 2, 0) || 1
    const slope = sxy / sxx
    let cum = 0
    return rows.map((r, k) => {
      cum += r.cost
      const win = rows.slice(Math.max(0, k - 6), k + 1)
      return {
        ...r,
        cum: Math.round(cum * 100) / 100,
        avg7: k >= 6 ? Math.round(win.reduce((s, x) => s + x.kcal, 0) / win.length) : null,
        trend: Math.round((my + slope * (r.i - mx)) * 100) / 100,
        over: r.kcal > plan.max_kcal_per_day,
      }
    })
  }, [plan, locale, monthly])

  const total = days.at(-1)?.cum ?? 0
  const avgKcal = days.reduce((s, d) => s + d.kcal, 0) / (days.length || 1)
  const avgCost = total / (days.length || 1)
  const trendDelta = days.length > 1 ? days.at(-1)!.trend - days[0].trend : 0
  const crossDay = plan.budget ? days.find((d) => d.cum > plan.budget!) : undefined

  const meals = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of plan.entries) m.set(e.meal_slot, (m.get(e.meal_slot) ?? 0) + entryCost(e))
    return MEAL_SLOTS.filter((s) => m.has(s))
      .map((s) => ({ slot: s, name: t(`slots.${s}`), cost: Math.round(m.get(s)! * 100) / 100, share: m.get(s)! / (total || 1) }))
      .sort((a, b) => b.cost - a.cost)
  }, [plan.entries, total, t])

  const axis = { stroke: C.grid, tick: { fill: C.text, fontSize: 12 }, tickLine: false }
  const grid = <CartesianGrid vertical={false} stroke={C.grid} />
  const x = <XAxis dataKey="label" {...axis} interval={monthly ? 'preserveStartEnd' : 0} minTickGap={8} />
  const refLabel = (value: string) => ({ value, position: 'insideTopRight' as const, fill: C.text, fontSize: 12 })

  const summary: Record<View, string> = {
    kcal: t('charts.kcal_sub', { avg: num(avgKcal), cap: num(plan.max_kcal_per_day), over: days.filter((d) => d.over).length }),
    cost: t('charts.cost_sub', { avg: eur(avgCost), dir: Math.abs(trendDelta) < 0.25 ? t('charts.flat') : trendDelta > 0 ? t('charts.up', { by: eur(trendDelta) }) : t('charts.down', { by: eur(-trendDelta) }) }),
    cumulative: plan.budget
      ? crossDay
        ? t('charts.cum_over', { total: eur(total), budget: eur(plan.budget), day: crossDay.long })
        : t('charts.cum_under', { total: eur(total), left: eur(plan.budget - total) })
      : t('charts.cum_nobudget', { total: eur(total) }),
    macros: t('charts.macros_sub'),
    meals: t('charts.meals_sub', { name: meals[0]?.name ?? '', share: Math.round((meals[0]?.share ?? 0) * 100) }),
  }

  return (
    <section className="mt-8 rounded-3xl border bg-card p-4 sm:p-6" aria-label={t('charts.title')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t('charts.title')}</h2>
        <button type="button" onClick={() => setTable((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm hover:bg-accent" aria-pressed={table}>
          {table ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
          {table ? t('charts.show_chart') : t('charts.show_table')}
        </button>
      </div>

      <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as View)} className="mt-4 flex w-full flex-wrap justify-start gap-1.5" aria-label={t('charts.view')}>
        {VIEWS.map((v) => (
          <ToggleGroupItem key={v} value={v} className="rounded-full border px-3.5 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            {t(`charts.${v}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="mt-3 text-sm text-muted-foreground">{summary[view]}</p>

      {table ? (
        <DataTable view={view} days={days} meals={meals} t={t} />
      ) : (
        <div ref={box} className="mt-4 h-72 w-full sm:h-80">
          {seen && (
            <ResponsiveContainer width="100%" height="100%">
              {view === 'kcal' ? (
                <ComposedChart data={days} margin={{ top: 22, right: 8, left: -8, bottom: 0 }} barCategoryGap={monthly ? 2 : '30%'}>
                  {grid}
                  {x}
                  <YAxis {...axis} axisLine={false} width={48} tickFormatter={(v) => num(v)} />
                  <Tooltip cursor={{ fill: 'oklch(0.6 0.135 40 / 0.08)' }} content={(p) => <Tip {...p} rows={(d: Day) => [[t('charts.kcal_unit', { n: num(d.kcal) }), C.accent, d.over ? t('charts.over_cap') : undefined], ...(d.avg7 != null ? [[t('charts.avg7_val', { n: num(d.avg7) }), C.text] as Row] : [])]} />} />
                  <Bar dataKey="kcal" maxBarSize={24} radius={[4, 4, 0, 0]} {...anim}>
                    {days.map((d) => <CellFill key={d.i} fill={d.over ? C.over : C.accent} />)}
                  </Bar>
                  {monthly && <Line dataKey="avg7" stroke={C.text} strokeWidth={2} dot={false} connectNulls {...anim} name={t('charts.avg7')} />}
                  <ReferenceLine y={plan.max_kcal_per_day} stroke={C.text} strokeWidth={1.5} strokeDasharray="6 4" label={refLabel(t('charts.cap_line', { n: num(plan.max_kcal_per_day) }))} />
                </ComposedChart>
              ) : view === 'cost' ? (
                <ComposedChart data={days} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
                  {grid}
                  {x}
                  <YAxis {...axis} axisLine={false} width={64} tickFormatter={(v) => eur(v)} />
                  <Tooltip cursor={{ stroke: C.text, strokeWidth: 1 }} content={(p) => <Tip {...p} rows={(d: Day) => [[eur(d.cost), C.accent], [t('charts.trend_val', { v: eur(d.trend) }), C.text]]} />} />
                  <Area dataKey="cost" stroke="none" fill={C.accent} fillOpacity={0.1} {...anim} />
                  <Line dataKey="cost" stroke={C.accent} strokeWidth={2} dot={{ r: 4, fill: C.accent, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }} {...anim} />
                  <Line dataKey="trend" stroke={C.text} strokeWidth={1.5} strokeDasharray="6 4" dot={false} activeDot={false} {...anim} />
                  <ReferenceLine y={avgCost} stroke="transparent" label={refLabel(t('charts.avg_line', { v: eur(avgCost) }))} />
                </ComposedChart>
              ) : view === 'cumulative' ? (
                <ComposedChart data={days} margin={{ top: 22, right: 8, left: 0, bottom: 0 }}>
                  {grid}
                  {x}
                  <YAxis {...axis} axisLine={false} width={68} tickFormatter={(v) => eur(v)} domain={[0, (max: number) => niceCeil(Math.max(max, plan.budget ?? 0) * 1.08)]} />
                  <Tooltip cursor={{ stroke: C.text, strokeWidth: 1 }} content={(p) => <Tip {...p} rows={(d: Day) => [[eur(d.cum), C.accent], [t('charts.that_day', { v: eur(d.cost) }), C.text]]} />} />
                  <Area dataKey="cum" stroke={C.accent} strokeWidth={2} fill={C.accent} fillOpacity={0.1} {...anim} />
                  {plan.budget != null && <ReferenceLine y={plan.budget} stroke={C.text} strokeWidth={1.5} strokeDasharray="6 4" label={refLabel(t('charts.budget_line', { v: eur(plan.budget) }))} />}
                </ComposedChart>
              ) : view === 'macros' ? (
                <ComposedChart data={days} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barCategoryGap={monthly ? 2 : '30%'}>
                  {grid}
                  {x}
                  <YAxis {...axis} axisLine={false} width={48} tickFormatter={(v) => num(v)} />
                  <Tooltip cursor={{ fill: 'oklch(0.6 0.135 40 / 0.06)' }} content={(p) => <Tip {...p} rows={(d: Day) => [[`${num(d.protein)} kcal`, C.protein, t('charts.protein')], [`${num(d.carbs)} kcal`, C.carbs, t('charts.carbs')], [`${num(d.fat)} kcal`, C.fat, t('charts.fat')]]} />} />
                  {/* surface-colour stroke = the 2px gap between stacked segments */}
                  <Bar dataKey="protein" stackId="m" fill={C.protein} stroke="#fff" strokeWidth={2} maxBarSize={24} {...anim} />
                  <Bar dataKey="carbs" stackId="m" fill={C.carbs} stroke="#fff" strokeWidth={2} maxBarSize={24} {...anim} />
                  <Bar dataKey="fat" stackId="m" fill={C.fat} stroke="#fff" strokeWidth={2} maxBarSize={24} radius={[4, 4, 0, 0]} {...anim} />
                </ComposedChart>
              ) : (
                <ComposedChart data={meals} layout="vertical" margin={{ top: 4, right: 64, left: 8, bottom: 0 }} barCategoryGap="28%">
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" {...axis} axisLine={false} width={96} />
                  <Tooltip cursor={{ fill: 'oklch(0.6 0.135 40 / 0.06)' }} content={(p) => <Tip {...p} rows={(m: MealRow) => [[eur(m.cost), C.accent, `${Math.round(m.share * 100)}%`]]} title={(m: MealRow) => m.name} />} />
                  <Bar dataKey="cost" fill={C.accent} maxBarSize={24} radius={[0, 4, 4, 0]} {...anim}>
                    <LabelList dataKey="cost" position="right" formatter={(v) => eur(Number(v))} fill="#191919" fontSize={13} />
                  </Bar>
                </ComposedChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      )}

      {!table && <Legend view={view} monthly={monthly} hasBudget={plan.budget != null} t={t} />}
    </section>
  )
}

type Row = [value: string, colour: string, note?: string]

// Value first and strong, the name secondary; a short line key per row.
// Loose props on purpose: recharts' own tooltip types don't compose with a generic row builder.
function Tip<T>({ active, payload, rows, title }: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }>; rows: (d: T) => Row[]; title?: (d: T) => string }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as T
  return (
    <div className="min-w-40 rounded-xl border bg-popover px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-xs capitalize text-muted-foreground">{title ? title(d) : (d as unknown as Day).long}</p>
      {rows(d).map(([v, c, note], k) => (
        <div key={k} className="flex items-center gap-2">
          <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: c }} />
          <span className="font-semibold tabular-nums">{v}</span>
          {note && <span className="text-xs text-muted-foreground">{note}</span>}
        </div>
      ))}
    </div>
  )
}

function Legend({ view, monthly, hasBudget, t }: { view: View; monthly: boolean; hasBudget: boolean; t: (k: string) => string }) {
  const items: { label: string; colour: string; kind: 'box' | 'line' | 'dash' }[] =
    view === 'kcal'
      ? [{ label: t('charts.kcal_day'), colour: C.accent, kind: 'box' }, { label: t('charts.over_cap'), colour: C.over, kind: 'box' }, ...(monthly ? [{ label: t('charts.avg7'), colour: C.text, kind: 'line' as const }] : []), { label: t('charts.cap'), colour: C.text, kind: 'dash' }]
      : view === 'cost'
        ? [{ label: t('charts.cost_day'), colour: C.accent, kind: 'line' }, { label: t('charts.trend'), colour: C.text, kind: 'dash' }]
        : view === 'cumulative'
          ? [{ label: t('charts.spent_so_far'), colour: C.accent, kind: 'box' }, ...(hasBudget ? [{ label: t('charts.budget'), colour: C.text, kind: 'dash' as const }] : [])]
          : view === 'macros'
            ? [{ label: t('charts.protein'), colour: C.protein, kind: 'box' }, { label: t('charts.carbs'), colour: C.carbs, kind: 'box' }, { label: t('charts.fat'), colour: C.fat, kind: 'box' }]
            : []
  if (!items.length) return null
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.kind === 'box' ? (
            <span className="size-2.5 rounded-sm" style={{ background: it.colour }} />
          ) : (
            <span className={cn('w-4 border-t-2', it.kind === 'dash' && 'border-dashed')} style={{ borderColor: it.colour }} />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  )
}

// The same numbers as a table: the accessible, exact view of every chart.
function DataTable({ view, days, meals, t }: { view: View; days: Day[]; meals: { slot: string; name: string; cost: number; share: number }[]; t: (k: string) => string }) {
  if (view === 'meals')
    return (
      <table className="mt-4 w-full text-sm">
        <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 font-medium">{t('charts.meal')}</th><th className="py-2 text-right font-medium">{t('charts.cost_col')}</th><th className="py-2 text-right font-medium">%</th></tr></thead>
        <tbody>{meals.map((m) => <tr key={m.slot} className="border-b last:border-0"><td className="py-2">{m.name}</td><td className="py-2 text-right tabular-nums">{eur(m.cost)}</td><td className="py-2 text-right tabular-nums">{Math.round(m.share * 100)}%</td></tr>)}</tbody>
      </table>
    )
  return (
    <div className="mt-4 max-h-80 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card"><tr className="border-b text-left text-muted-foreground">
          <th className="py-2 font-medium">{t('charts.day')}</th>
          <th className="py-2 text-right font-medium">kcal</th>
          <th className="py-2 text-right font-medium">{t('charts.protein')}</th>
          <th className="py-2 text-right font-medium">{t('charts.carbs')}</th>
          <th className="py-2 text-right font-medium">{t('charts.fat')}</th>
          <th className="py-2 text-right font-medium">{t('charts.cost_col')}</th>
          <th className="py-2 text-right font-medium">{t('charts.cum_col')}</th>
        </tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.i} className="border-b last:border-0">
              <td className="py-1.5 capitalize">{d.long}</td>
              <td className={cn('py-1.5 text-right tabular-nums', d.over && 'font-semibold text-destructive')}>{num(d.kcal)}</td>
              <td className="py-1.5 text-right tabular-nums">{num(d.protein)}</td>
              <td className="py-1.5 text-right tabular-nums">{num(d.carbs)}</td>
              <td className="py-1.5 text-right tabular-nums">{num(d.fat)}</td>
              <td className="py-1.5 text-right tabular-nums">{eur(d.cost)}</td>
              <td className="py-1.5 text-right tabular-nums">{eur(d.cum)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

