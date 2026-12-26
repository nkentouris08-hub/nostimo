import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Copy, ListChecks, Minus, Plus, Save, Share2, ShoppingBasket, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { BudgetBar, ListGroups, StoreCompare, Suggestions } from '@/components/list/ListParts'
import { RecipeImage } from '@/components/recipe/RecipeImage'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import i18n from '@/i18n'
import { fetchRecipes } from '@/lib/api'
import { eur, qty, shortDate } from '@/lib/format'
import { applySuggestion, cacheList, cachedIndex, listToText, listTotal, mergeLines, type ListLine, type Suggestion } from '@/lib/list'
import { AiLimitError, callFunction, supabase } from '@/lib/supabase'
import { currentLang } from '@/lib/translate'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'
import { useSelection } from '@/state/selection'

type Step = 1 | 2 | 3 | 'result'
interface FitResult { total: number; suggestions: Suggestion[]; min_total: number; fits: boolean }

export default function ShoppingListPage() {
  const { t } = useTranslation()
  const sel = useSelection()
  const ids = useMemo(() => sel.items.map((i) => i.recipe_id).sort(), [sel.items])
  const recipes = useQuery({ queryKey: ['recipes', ids, currentLang()], queryFn: () => fetchRecipes(ids), enabled: ids.length > 0, placeholderData: (prev) => prev })
  const [step, setStep] = useState<Step>(1)
  const [budget, setBudget] = useState('')
  const [home, setHome] = useState<Set<string>>(new Set())

  const merged = useMemo(() => mergeLines(recipes.data ?? [], sel.items), [recipes.data, sel.items])
  const mergedTotal = listTotal(merged)
  const budgetNum = Number(budget.replace(',', '.')) || null

  if (!sel.items.length && step !== 'result') return <EmptyList />

  return (
    <div className="container-page max-w-4xl pb-28 pt-6 sm:pt-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t('list.title')}</h1>

      {step !== 'result' && (
        <>
          <ol className="mt-6 flex items-center gap-2 text-sm" aria-label={t('list.title')}>
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="flex items-center gap-2">
                <span className={cn('grid size-7 place-items-center rounded-full text-xs font-semibold', step === n ? 'bg-primary text-primary-foreground' : (step as number) > n ? 'bg-success text-white' : 'bg-muted text-muted-foreground')}>{n}</span>
                <span className={cn(step === n ? 'font-medium' : 'text-muted-foreground', 'hidden sm:inline')}>{t(`list.step${n}`)}</span>
                {n < 3 && <span className="mx-1 h-px w-6 bg-border" />}
              </li>
            ))}
          </ol>

          {step === 1 && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold">{t('list.step1_title')}</h2>
              <ul className="mt-4 space-y-3">
                {sel.items.map((it) => (
                  <li key={it.recipe_id} className="flex items-center gap-3 rounded-3xl border bg-card p-3">
                    <RecipeImage src={it.image_url} alt={it.title} className="size-16 shrink-0 rounded-2xl" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/recipe/${it.recipe_id}`} className="line-clamp-2 font-medium hover:text-primary">{it.title}</Link>
                      {(it.times ?? 1) > 1 && <p className="text-xs text-muted-foreground">{t('list.from_plan')} · ×{it.times}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" aria-label="−" disabled={it.servings <= 1} onClick={() => sel.setServings(it.recipe_id, it.servings - 1)}><Minus /></Button>
                      <span className="w-14 text-center text-sm tabular-nums">{t('common.servings', { count: it.servings })}</span>
                      <Button variant="outline" size="icon" aria-label="+" disabled={it.servings >= 20} onClick={() => sel.setServings(it.recipe_id, it.servings + 1)}><Plus /></Button>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={t('common.remove')} onClick={() => sel.remove(it.recipe_id)}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex justify-end">
                <Button size="lg" onClick={() => setStep(2)} disabled={recipes.isLoading}>{t('common.next')}<ArrowRight /></Button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold">{t('list.step2_title')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('common.total')}: {recipes.isLoading ? '…' : eur(mergedTotal)} · {t('common.optional')}</p>
              <label className="mt-5 flex max-w-xs items-center gap-2 rounded-2xl border bg-card px-4 py-3 focus-within:ring-2 focus-within:ring-ring/40">
                <input
                  inputMode="decimal"
                  autoFocus
                  value={budget}
                  onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ''))}
                  placeholder={String(Math.ceil(mergedTotal))}
                  aria-label={t('list.budget')}
                  className="w-full bg-transparent text-2xl font-semibold outline-none placeholder:text-muted-foreground/40"
                />
                <span className="text-xl font-semibold text-muted-foreground">€</span>
              </label>
              <Nav onBack={() => setStep(1)} onNext={() => setStep(3)} />
            </section>
          )}

          {step === 3 && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold">{t('list.step3_title')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('list.step3_sub')}</p>
              {recipes.isLoading ? (
                <Skeleton className="mt-4 h-64 rounded-3xl" />
              ) : (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {merged.map((l) => (
                    <li key={l.key}>
                      <label className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border bg-card px-4 py-3', home.has(l.key) && 'border-primary/50 bg-terracotta-soft/40')}>
                        <Checkbox
                          checked={home.has(l.key)}
                          onCheckedChange={() => setHome((h) => {
                            const n = new Set(h)
                            if (n.has(l.key)) n.delete(l.key)
                            else n.add(l.key)
                            return n
                          })}
                        />
                        <span className="min-w-0 flex-1 text-sm">{l.name} <span className="text-muted-foreground">· {qty(l.quantity, l.unit)}</span></span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <Nav onBack={() => setStep(2)} onNext={() => setStep('result')} nextLabel={t('list.build')} nextIcon={<ListChecks />} />
            </section>
          )}
        </>
      )}

      {step === 'result' && (
        <Result
          initial={merged.filter((l) => !home.has(l.key))}
          budget={budgetNum}
          recipes={sel.items.map((i) => ({ recipe_id: i.recipe_id, title: i.title, servings: i.servings }))}
          onBack={() => setStep(3)}
        />
      )}

      <SavedLists />
    </div>
  )
}

function Nav({ onBack, onNext, nextLabel, nextIcon }: { onBack: () => void; onNext: () => void; nextLabel?: string; nextIcon?: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="mt-8 flex justify-between gap-2">
      <Button variant="outline" size="lg" onClick={onBack}><ArrowLeft />{t('common.back')}</Button>
      <Button size="lg" onClick={onNext}>{nextLabel ?? t('common.next')}{nextIcon ?? <ArrowRight />}</Button>
    </div>
  )
}

function Result({ initial, budget, recipes, onBack }: { initial: ListLine[]; budget: number | null; recipes: { recipe_id: string; title: string; servings: number }[]; onBack: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, requireUser, openGate } = useAuth()
  const [lines, setLines] = useState<ListLine[]>(initial)
  const [title, setTitle] = useState(`${t('list.title')} · ${shortDate(new Date().toISOString())}`)
  const [fit, setFit] = useState<FitResult | null>(null)
  const total = listTotal(lines)

  const fitM = useMutation({
    mutationFn: () =>
      callFunction<FitResult>('fit-list', {
        lang: i18n.resolvedLanguage === 'en' ? 'en' : 'el',
        budget: budget!,
        items: lines.map((l) => ({ key: l.key, name: l.name, quantity: Math.round(l.quantity * 10) / 10, unit: l.unit, est_price: l.est_price, category: l.category, ingredient_id: l.ingredient_id })),
      }),
    onSuccess: (r) => {
      if (r.fits && !r.suggestions.length) toast.success(t('list.fits_now'))
      setFit(r)
    },
    onError: (e) => (e instanceof AiLimitError ? openGate('limit') : toast.error(t('common.error_generic'))),
  })

  const accept = (s: Suggestion) => {
    setLines((ls) => applySuggestion(ls, s))
    setFit((f) => (f ? { ...f, suggestions: f.suggestions.filter((x) => x.item_key !== s.item_key) } : f))
  }
  const reject = (s: Suggestion) => setFit((f) => (f ? { ...f, suggestions: f.suggestions.filter((x) => x.id !== s.id) } : f))
  const toggle = (key: string) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, checked: !l.checked } : l)))

  const text = () => listToText(title, lines)
  const copy = async () => {
    await navigator.clipboard.writeText(text())
    toast.success(t('common.copied'))
  }
  const share = async () => {
    if (navigator.share) await navigator.share({ title, text: text() }).catch(() => {})
    else await copy()
  }

  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('shopping_lists')
        .insert({ user_id: user!.id, title: title.trim() || t('list.title'), budget, total, recipes })
        .select('id,created_at')
        .single()
      if (error) throw error
      const { data: rows, error: e2 } = await supabase.from('shopping_list_items').insert(
        lines.map((l, i) => ({
          list_id: data.id,
          ingredient_id: l.ingredient_id,
          name: l.name,
          quantity: Math.round(l.quantity * 1000) / 1000,
          unit: l.unit,
          category: l.category,
          est_price: l.est_price,
          price_source: l.price_source,
          checked: !!l.checked,
          position: i,
          quantity_canonical: l.quantity_canonical,
        })),
      ).select('id,position')
      if (e2) throw e2
      // The offline copy must use the database ids, so ticks made offline sync to the right rows.
      const idAt = new Map((rows ?? []).map((r) => [r.position as number, r.id as string]))
      cacheList({ id: data.id, title, budget, total, created_at: data.created_at, recipes, lines: lines.map((l, i) => ({ ...l, key: idAt.get(i) ?? l.key })) })
      return data.id as string
    },
    onSuccess: (id) => {
      toast.success(t('list.saved'))
      navigate(`/list/${id}`)
    },
    onError: () => toast.error(t('common.error_generic')),
  })

  const over = budget != null && total > budget

  return (
    <div className="mt-6 space-y-6">
      <Button variant="ghost" size="sm" className="-ml-2" onClick={onBack}><ArrowLeft />{t('common.back')}</Button>
      <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 rounded-2xl text-lg font-semibold" aria-label="Title" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <BudgetBar total={total} budget={budget} />
          {over && !fit && (
            <Button size="lg" onClick={() => fitM.mutate()} disabled={fitM.isPending} className="w-full">
              <Sparkles />
              {fitM.isPending ? t('list.fitting') : t('list.fit')}
            </Button>
          )}
          {fit && !fit.suggestions.length && over && budget && (
            <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{t('list.cant_fit', { budget: eur(budget), min: eur(total) })}</p>
          )}
          {fit && fit.suggestions.length > 0 && budget && (
            <Suggestions items={fit.suggestions} onAccept={accept} onReject={reject} minTotal={fit.min_total} budget={budget} fits={fit.fits} />
          )}
          <div className="flex items-baseline justify-between">
            <p className="text-sm text-muted-foreground">{t('list.items', { count: lines.length })}</p>
            <p className="font-semibold tabular-nums">{t('common.total')}: {eur(total)}</p>
          </div>
          <ListGroups lines={lines} onToggle={toggle} />
          <p className="text-xs text-muted-foreground">{t('price.prorated')}</p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={copy}><Copy />{t('list.copy')}</Button>
            <Button variant="outline" onClick={share}><Share2 />{t('list.share')}</Button>
            <Button className="col-span-2" size="lg" disabled={save.isPending} onClick={() => requireUser('save') && save.mutate()}><Save />{t('list.save')}</Button>
          </div>
          <StoreCompare lines={lines} />
        </aside>
      </div>
    </div>
  )
}

function EmptyList() {
  const { t } = useTranslation()
  return (
    <div className="container-page max-w-4xl pb-28 pt-6 sm:pt-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t('list.title')}</h1>
      <div className="mx-auto mt-14 flex max-w-md flex-col items-center text-center">
        <div className="grid size-14 place-items-center rounded-full bg-terracotta-soft text-primary"><ShoppingBasket className="size-6" /></div>
        <h2 className="mt-4 text-xl font-semibold">{t('list.empty_title')}</h2>
        <p className="mt-2 text-muted-foreground">{t('list.empty_body')}</p>
        <Button asChild className="mt-6"><Link to="/search">{t('list.find')}</Link></Button>
      </div>
      <SavedLists />
    </div>
  )
}

function SavedLists() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const q = useQuery({
    queryKey: ['lists', user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from('shopping_lists').select('id,title,total,created_at').order('created_at', { ascending: false }).limit(30)
      if (error) throw error
      return data as { id: string; title: string; total: number; created_at: string }[]
    },
  })
  const lists = q.data ?? (q.isError || !navigator.onLine ? cachedIndex() : [])
  if (!user || !lists.length) return null
  return (
    <section className="mt-14">
      <h2 className="text-xl font-semibold">{t('list.saved_lists')}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {lists.map((l) => (
          <li key={l.id}>
            <Link to={`/list/${l.id}`} className="lift flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
              <span className="min-w-0">
                <span className="block truncate font-medium">{l.title}</span>
                <span className="text-xs text-muted-foreground">{shortDate(l.created_at)}</span>
              </span>
              <span className="font-semibold tabular-nums">{eur(Number(l.total))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
