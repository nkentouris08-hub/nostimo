import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { ArrowRight, Check, Minus, Replace, Sparkles, Store, Trash2, X } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PriceLabel } from '@/components/recipe/Badges'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { APP_NAME } from '@/config'
import { useStorePrices } from '@/lib/api'
import { eur, qty } from '@/lib/format'
import { byCategory, listTotal, type ListLine, type Suggestion } from '@/lib/list'
import { storeName, storeTotals } from '@/lib/stores'
import { cn } from '@/lib/utils'

gsap.registerPlugin(Flip)

export function BudgetBar({ total, budget }: { total: number; budget: number | null }) {
  const { t } = useTranslation()
  if (!budget) return null
  const over = total > budget
  const pct = Math.min((total / budget) * 100, 100)
  return (
    <div className="rounded-3xl border bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t('list.budget')}</p>
        <p className="text-lg font-semibold tabular-nums">{t('list.of_budget', { total: eur(total), budget: eur(budget) })}</p>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn('h-full rounded-full transition-all duration-500', over ? 'bg-destructive' : 'bg-success')} style={{ width: `${pct}%` }} />
      </div>
      <p className={cn('mt-2 text-sm font-medium', over ? 'text-destructive' : 'text-success')}>
        {over ? t('list.over_by', { amount: eur(total - budget) }) : t('list.under_by', { amount: eur(budget - total) })}
      </p>
    </div>
  )
}

// The list as a till receipt, like the ingredients on a recipe page: one paper, a dashed rule per
// aisle, the total at the bottom. A ticked item gets a line drawn through it and slides to the
// bottom of its aisle (GSAP Flip), so what is still to buy stays on top.
export function ListGroups({ lines, onToggle }: { lines: ListLine[]; onToggle?: (key: string) => void }) {
  const { t } = useTranslation()
  const paper = useRef<HTMLDivElement>(null)
  const flip = useRef<Flip.FlipState | null>(null)
  const toggle = (key: string) => {
    if (paper.current && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) flip.current = Flip.getState(paper.current.querySelectorAll('[data-flip-id]'))
    onToggle?.(key)
  }
  // After the re-render, slide each row from where it was to where it is now.
  useLayoutEffect(() => {
    const state = flip.current
    if (!state) return
    flip.current = null
    Flip.from(state, { duration: 0.5, ease: 'power2.inOut' })
  })
  const total = listTotal(lines)
  return (
    <div ref={paper} className="drop-shadow-[0_16px_20px_oklch(0.25_0.04_40/0.14)]">
      <div className="receipt bg-card pb-7">
        <p className="flex items-baseline justify-between gap-3 px-4 pt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:px-5">
          <span>{APP_NAME}</span>
          <span>{t('list.items', { count: lines.length })}</span>
        </p>
        {byCategory(lines).map((g) => (
          <section key={g.category}>
            <h3 className="mt-5 flex items-center gap-3 px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:px-5">
              <span aria-hidden className="flex-1 border-t border-dashed border-foreground/20" />
              {t(`categories.${g.category}`)}
              <span aria-hidden className="flex-1 border-t border-dashed border-foreground/20" />
            </h3>
            <ul className="mt-1 divide-y divide-dashed divide-foreground/15">
              {/* Still to buy first; the order among each half stays as it was. */}
              {[...g.lines].sort((a, b) => Number(!!a.checked) - Number(!!b.checked)).map((l) => (
                // The row stays solid and only its contents dim, so a row sliding past another covers it.
                <li key={l.key} data-flip-id={l.key} className={cn('flex items-center gap-3 bg-card px-4 py-3 sm:px-5 [&>*]:transition-opacity [&>*]:duration-300', l.checked && '[&>*]:opacity-50')}>
                  {onToggle && <Checkbox checked={!!l.checked} onCheckedChange={() => toggle(l.key)} aria-label={l.name} className="size-5" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium"><span className="strike" data-on={!!l.checked}>{l.name}</span></p>
                    <p className="truncate text-xs text-muted-foreground">{qty(l.quantity, l.unit)}{l.recipes.length > 0 && ` · ${l.recipes.join(', ')}`}</p>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-medium tabular-nums">{eur(l.est_price)}</span>
                    <PriceLabel source={l.price_source} date={l.price_date} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-dashed border-foreground/20 px-4 pt-4 sm:px-5">
          <span className="font-mono text-sm font-bold uppercase tracking-[0.14em]">{t('common.total')}</span>
          <span className="font-heading text-2xl font-semibold tabular-nums">{eur(total)}</span>
        </div>
      </div>
    </div>
  )
}

export function StoreCompare({ lines }: { lines: ListLine[] }) {
  const { t } = useTranslation()
  const ids = useMemo(() => lines.map((l) => l.ingredient_id).filter((x): x is string => Boolean(x)), [lines])
  const prices = useStorePrices(ids)
  const stores = useMemo(() => storeTotals(lines, prices.data ?? []), [lines, prices.data])
  const [all, setAll] = useState(false)
  if (!stores.length) return null
  const max = stores.at(-1)!.total
  return (
    <section className="rounded-3xl border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Store className="size-5 text-primary" />{t('list.compare_title')}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{t('list.compare_note')}</p>
      <ol className="mt-4 space-y-2.5">
        {(all ? stores : stores.slice(0, 5)).map((s, i) => (
          <li key={s.store}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={cn('font-medium', i === 0 && 'text-success')}>
                {storeName(s.store)}
                {i === 0 && <span className="ml-2 rounded-full bg-success px-2 py-0.5 text-[11px] text-white">{t('recipe.cheapest')}</span>}
              </span>
              <span className="font-semibold tabular-nums">{eur(s.total)}</span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-muted">
              <div className={cn('h-full rounded-full', i === 0 ? 'bg-success' : 'bg-primary/40')} style={{ width: `${(s.total / max) * 100}%` }} />
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{t('recipe.stores_coverage', { real: s.real, total: s.items })}</p>
          </li>
        ))}
      </ol>
      {stores.length > 5 && (
        <Button variant="ghost" size="sm" className="mt-2 -ml-2" onClick={() => setAll((v) => !v)}>
          {all ? t('recipe.fewer_stores') : t('recipe.all_stores', { count: stores.length })}
        </Button>
      )}
    </section>
  )
}

const ICON = { substitute: Replace, reduce: Minus, drop: Trash2 }

export function Suggestions({ items, onAccept, onReject, minTotal, budget, fits }: { items: Suggestion[]; onAccept: (s: Suggestion) => void; onReject: (s: Suggestion) => void; minTotal: number; budget: number; fits: boolean }) {
  const { t } = useTranslation()
  return (
    <section className="rounded-3xl border border-primary/30 bg-terracotta-soft/40 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-primary" />{t('list.suggestions')}</h2>
      {!fits && <p className="mt-2 text-sm text-muted-foreground">{t('list.cant_fit', { budget: eur(budget), min: eur(minTotal) })}</p>}
      <ul className="mt-4 space-y-3">
        {items.map((s) => {
          const Icon = ICON[s.type]
          return (
            <li key={s.id} className="rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-terracotta-soft text-primary"><Icon className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-primary">{t(`list.${s.type === 'substitute' ? 'substitute' : s.type}`)} · {t('list.saves', { amount: eur(s.saves) })}</p>
                  <p className="mt-1 font-medium">
                    {s.old_name}
                    {s.type !== 'drop' && (
                      <>
                        <ArrowRight className="mx-1.5 inline size-3.5 text-muted-foreground" />
                        {s.type === 'substitute' ? s.new_name : qty(s.new_quantity, s.new_unit)}
                      </>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{s.reason}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => onAccept(s)}><Check />{t('common.accept')}</Button>
                <Button size="sm" variant="ghost" onClick={() => onReject(s)}><X />{t('common.reject')}</Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
