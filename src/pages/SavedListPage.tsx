import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, Share2, Trash2, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BudgetBar, ListGroups, StoreCompare } from '@/components/list/ListParts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Category } from '@/config'
import { eur, shortDate } from '@/lib/format'
import { cachedList, cacheList, listToText, listTotal, uncacheList, type SavedList } from '@/lib/list'
import { supabase } from '@/lib/supabase'
import type { PriceSource } from '@/lib/types'
import { useAuth } from '@/state/auth'

// A saved list keeps the names it was saved with. In the other language, items linked to the catalogue
// show the catalogue's name instead, so an English screen never shows a Greek "Σκόρδο".
const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/
function useLocalNames<T extends { ingredient_id: string | null; name: string }>(lines: T[]): T[] {
  const { i18n } = useTranslation()
  const lang = i18n.resolvedLanguage === 'en' ? 'en' : 'el'
  const ids = useMemo(() => [...new Set(lines.map((l) => l.ingredient_id).filter((x): x is string => Boolean(x)))].sort(), [lines])
  const names = useQuery({
    queryKey: ['ingredient-names', ids],
    enabled: ids.length > 0 && navigator.onLine,
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase.from('ingredients').select('id,name_el,name_en').in('id', ids)
      return new Map((data ?? []).map((i) => [i.id as string, { el: i.name_el as string, en: i.name_en as string }]))
    },
  })
  return useMemo(
    () =>
      lines.map((l) => {
        const wrong = lang === 'en' ? GREEK.test(l.name) : !GREEK.test(l.name)
        const n = l.ingredient_id ? names.data?.get(l.ingredient_id)?.[lang] : undefined
        return wrong && n ? { ...l, name: n } : l
      }),
    [lines, lang, names.data],
  )
}

// Tick changes made offline wait here until the network is back.
const PENDING = (id: string) => `nostimo.list.pending.${id}`
const readPending = (id: string): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(PENDING(id)) ?? '{}')
  } catch {
    return {}
  }
}

async function loadList(id: string): Promise<SavedList | null> {
  const { data, error } = await supabase
    .from('shopping_lists')
    .select('id,title,budget,total,created_at,recipes,shopping_list_items(id,ingredient_id,name,quantity,unit,category,est_price,price_source,checked,position,quantity_canonical)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const items = [...(data.shopping_list_items ?? [])].sort((a, b) => a.position - b.position)
  const list: SavedList = {
    id: data.id,
    title: data.title,
    budget: data.budget != null ? Number(data.budget) : null,
    total: Number(data.total),
    created_at: data.created_at,
    recipes: data.recipes ?? [],
    lines: items.map((i) => ({
      key: i.id,
      ingredient_id: i.ingredient_id,
      name: i.name,
      quantity: Number(i.quantity),
      unit: i.unit,
      quantity_canonical: i.quantity_canonical != null ? Number(i.quantity_canonical) : null,
      category: i.category as Category,
      est_price: Number(i.est_price),
      price_source: i.price_source as PriceSource,
      price_date: null,
      recipes: [],
      checked: i.checked,
    })),
  }
  // Ticks not yet synced win over what the server sent, in the offline copy too.
  const pending = readPending(id)
  for (const l of list.lines) if (l.key in pending) l.checked = pending[l.key]
  cacheList(list)
  return list
}

export default function SavedListPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { user, loading } = useAuth()
  const q = useQuery({ queryKey: ['list', id], queryFn: () => loadList(id!), enabled: Boolean(id && user), retry: navigator.onLine ? 1 : 0 })
  const fromCache = !q.data && id ? cachedList(id) : null
  const list = q.data ?? fromCache
  const offline = !q.data && Boolean(fromCache)
  const [lines, setLines] = useState(list?.lines ?? [])
  const shownLines = useLocalNames(lines)

  // Fresh data replaces the lines, but ticks not yet synced win.
  useEffect(() => {
    if (!list || !id) return
    const pending = readPending(id)
    setLines(list.lines.map((l) => (l.key in pending ? { ...l, checked: pending[l.key] } : l)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, fromCache?.id])

  const flush = useCallback(async () => {
    if (!id || !navigator.onLine) return
    const pending = readPending(id)
    if (!Object.keys(pending).length) return
    for (const [itemId, checked] of Object.entries(pending)) {
      const { error } = await supabase.from('shopping_list_items').update({ checked }).eq('id', itemId)
      if (error) return
      const now = readPending(id)
      if (now[itemId] === checked) delete now[itemId]
      localStorage.setItem(PENDING(id), JSON.stringify(now))
    }
    // Reload once synced, so a load that started before the ticks can't leave stale data behind.
    void qc.invalidateQueries({ queryKey: ['list', id] })
  }, [id, qc])

  useEffect(() => {
    void flush()
    window.addEventListener('online', flush)
    return () => window.removeEventListener('online', flush)
  }, [flush])

  const toggle = (key: string) => {
    if (!list || !id) return
    const next = lines.map((l) => (l.key === key ? { ...l, checked: !l.checked } : l))
    setLines(next)
    cacheList({ ...list, lines: next })
    const pending = readPending(id)
    pending[key] = !!next.find((l) => l.key === key)?.checked
    localStorage.setItem(PENDING(id), JSON.stringify(pending))
    void flush()
  }

  const remove = async () => {
    if (!id || !confirm(t('common.delete') + '?')) return
    const { error } = await supabase.from('shopping_lists').delete().eq('id', id)
    if (error) return toast.error(t('common.error_generic'))
    uncacheList(id)
    localStorage.removeItem(PENDING(id))
    qc.invalidateQueries({ queryKey: ['lists'] })
    toast.success(t('common.deleted'))
    navigate('/list')
  }

  const text = () => listToText(list?.title ?? '', shownLines)
  const copy = async () => {
    await navigator.clipboard.writeText(text())
    toast.success(t('common.copied'))
  }
  const share = async () => {
    if (navigator.share) await navigator.share({ title: list?.title, text: text() }).catch(() => {})
    else await copy()
  }

  if ((q.isLoading || loading) && !fromCache)
    return (
      <div className="container-page max-w-4xl space-y-4 pt-10">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )

  if (!list)
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-semibold">{t('common.not_found_title')}</h1>
        <Button asChild variant="outline" className="mt-6"><Link to="/list">{t('list.title')}</Link></Button>
      </div>
    )

  const total = listTotal(lines)
  const done = lines.filter((l) => l.checked).length

  return (
    <div className="container-page max-w-4xl pb-28 pt-4 sm:pt-8">
      <Button variant="ghost" size="sm" className="-ml-2 mb-3" asChild><Link to="/list"><ArrowLeft />{t('list.saved_lists')}</Link></Button>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{list.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {shortDate(list.created_at)} · {t('list.items', { count: lines.length })} · {done}/{lines.length} ✓
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs">
          {offline && <WifiOff className="size-3.5" />}
          {t('list.offline_ready')}
        </span>
      </div>

      {list.recipes.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {list.recipes.map((r) => (
            <li key={r.recipe_id}>
              <Link to={`/recipe/${r.recipe_id}`} className="inline-block rounded-full border bg-card px-3 py-1 text-sm hover:border-primary">{r.title} · {r.servings}</Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <BudgetBar total={total} budget={list.budget} />
          <div className="flex items-baseline justify-between">
            <p className="text-sm text-muted-foreground">{t('list.items', { count: lines.length })}</p>
            <p className="font-semibold tabular-nums">{t('common.total')}: {eur(total)}</p>
          </div>
          <ListGroups lines={shownLines} onToggle={toggle} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={copy}><Copy />{t('list.copy')}</Button>
            <Button variant="outline" onClick={share}><Share2 />{t('list.share')}</Button>
            <Button variant="ghost" className="col-span-2 text-destructive" onClick={remove} disabled={offline}><Trash2 />{t('common.delete')}</Button>
          </div>
          {!offline && <StoreCompare lines={shownLines} />}
        </aside>
      </div>
    </div>
  )
}
