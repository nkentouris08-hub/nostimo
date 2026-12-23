import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Lock, Refrigerator, RotateCcw, Users } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CardActions } from '@/components/recipe/CardActions'
import { RecipeCard, RecipeCardSkeleton } from '@/components/recipe/RecipeCard'
import { ChipInput } from '@/components/search/ChipInput'
import { Button } from '@/components/ui/button'
import { DIETS } from '@/config'
import { generateRecipes, useHeroImages } from '@/lib/api'
import { eur } from '@/lib/format'
import { AiLimitError } from '@/lib/supabase'
import type { RecipeFull } from '@/lib/types'
import { useLocalised } from '@/lib/translate'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'

const list = (v: string | null) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : [])
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim()

// Which of a recipe's ingredients the user already has: catalogue match first, then a loose name match.
function split(recipe: RecipeFull, haveIds: Set<string>, haveWords: string[]) {
  const has = (name: string, id: string | null) => {
    if (id && haveIds.has(id)) return true
    const n = norm(name)
    return haveWords.some((w) => w.length > 2 && (n.includes(w) || w.includes(n)))
  }
  const have = recipe.recipe_ingredients.filter((l) => has(l.name, l.ingredient_id))
  const missing = recipe.recipe_ingredients.filter((l) => !l.optional && !has(l.name, l.ingredient_id))
  return { have, missing, extra: missing.reduce((s, l) => s + l.est_price, 0) }
}

export default function CookWithPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, openGate } = useAuth()
  const haveParam = useMemo(() => list(params.get('have')), [params])
  const peopleParam = Number(params.get('people')) || 2
  const dietParam = useMemo(() => list(params.get('diet')), [params])
  const [have, setHave] = useState<string[]>(haveParam)
  const [people, setPeople] = useState(String(peopleParam))
  const [diets, setDiets] = useState<string[]>(dietParam)
  const ready = haveParam.length >= 2

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (have.length < 2) return toast.error(t('have.min_items'))
    const p = Math.min(Math.max(Number(people) || 2, 1), 20)
    const q = new URLSearchParams({ have: have.join(','), people: String(p) })
    if (diets.length) q.set('diet', diets.join(','))
    navigate(`/cook-with?${q}`)
  }

  const q = useQuery({
    queryKey: ['generate-have', params.toString()],
    enabled: ready,
    queryFn: () => generateRecipes({ mode: 'have', have: haveParam, people: peopleParam, budget: 0, occasion: 'everyday', diets: dietParam }),
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const limited = q.error instanceof AiLimitError
  useEffect(() => {
    if (limited) openGate('limit')
  }, [limited, openGate])

  const haveIds = useMemo(() => new Set(q.data?.have_ingredient_ids ?? []), [q.data])
  const haveWords = useMemo(() => haveParam.map(norm), [haveParam])
  const raw = useMemo(() => q.data?.recipes ?? [], [q.data])
  const { items: shown } = useLocalised(raw)
  const recipes = useMemo(
    () => shown.map((r) => ({ r, ...split(r, haveIds, haveWords) })).sort((a, b) => a.extra - b.extra),
    [shown, haveIds, haveWords],
  )
  const ids = useMemo(() => recipes.map((x) => x.r.id), [recipes])
  const images = useHeroImages(recipes.some((x) => !x.r.image_url) ? ids : [])

  return (
    <div className="container-page pb-28 pt-6 sm:pt-10">
      <div className="max-w-2xl">
        <h1 className="flex items-center gap-3 text-3xl font-semibold sm:text-4xl"><Refrigerator className="size-8 text-primary" />{t('have.title')}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{t('have.sub')}</p>
      </div>

      <form onSubmit={submit} className="mt-8 grid gap-4 rounded-3xl border bg-card p-5 lg:grid-cols-[1fr_auto_auto] lg:items-end">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t('search.have')}</p>
          <ChipInput value={have} onChange={setHave} placeholder={t('have.add_placeholder')} label={t('search.have')} />
        </div>
        <label className="space-y-2">
          <span className="block text-sm font-medium">{t('search.people')}</span>
          <span className="flex h-11 w-28 items-center gap-2 rounded-2xl border bg-background px-3">
            <Users className="size-4 text-muted-foreground" />
            <input inputMode="numeric" value={people} onChange={(e) => setPeople(e.target.value.replace(/\D/g, '').slice(0, 2))} className="w-full bg-transparent font-semibold outline-none" aria-label={t('search.people')} />
          </span>
        </label>
        <Button type="submit" size="lg" disabled={q.isFetching}>{t('have.go')}</Button>
        <div className="flex flex-wrap gap-2 lg:col-span-3">
          {DIETS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={diets.includes(d)}
              onClick={() => setDiets((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))}
              className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors', diets.includes(d) ? 'border-primary bg-terracotta-soft text-primary' : 'hover:bg-accent')}
            >
              {t(`diets.${d}`)}
            </button>
          ))}
        </div>
      </form>

      {q.isFetching && (
        <>
          <p className="mt-8 text-sm text-muted-foreground" aria-live="polite">{t('search.generating')}</p>
          <div className="mt-4 grid gap-5 md:grid-cols-3">{[0, 1, 2].map((i) => <RecipeCardSkeleton key={i} />)}</div>
        </>
      )}

      {!q.isFetching && limited && (
        <div className="mx-auto mt-14 max-w-md text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-terracotta-soft text-primary"><Lock className="size-5" /></div>
          <h2 className="mt-4 text-xl font-semibold">{t('gate.limit_title')}</h2>
          <p className="mt-2 text-muted-foreground">{t('gate.limit_body')}</p>
          {!user && <Button className="mt-6" onClick={() => navigate(`/auth?mode=signup&next=${encodeURIComponent(`/cook-with?${params}`)}`)}>{t('gate.cta')}</Button>}
        </div>
      )}

      {!q.isFetching && q.isError && !limited && (
        <div className="mx-auto mt-14 max-w-md text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-terracotta-soft text-primary"><CircleAlert className="size-5" /></div>
          <h2 className="mt-4 text-xl font-semibold">{t('search.error_title')}</h2>
          <p className="mt-2 text-muted-foreground">{t('search.error_body')}</p>
          <Button variant="outline" className="mt-6" onClick={() => q.refetch()}><RotateCcw />{t('common.retry')}</Button>
        </div>
      )}

      {!q.isFetching && recipes.length > 0 && (
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {recipes.map(({ r, have: got, missing, extra }) => {
            const url = images.data?.[r.id] ?? r.image_url
            return (
              <RecipeCard
                key={r.id}
                recipe={r}
                imageUrl={url}
                imagePending={!url && Date.now() - q.dataUpdatedAt < 95_000}
                extra={
                  <>
                    <div className="space-y-2 rounded-2xl bg-secondary/60 p-3 text-sm">
                      <p><span className="font-medium text-success">{t('have.you_have')}:</span> {got.map((l) => l.name).join(', ') || '–'}</p>
                      <p>
                        <span className="font-medium text-primary">{t('have.missing')}:</span>{' '}
                        {missing.length ? missing.map((l) => l.name).join(', ') : t('have.nothing_missing')}
                      </p>
                      <p className="flex items-baseline justify-between border-t pt-2">
                        <span className="text-muted-foreground">{t('have.extra_cost')}</span>
                        <span className="font-semibold tabular-nums">{eur(extra)}</span>
                      </p>
                    </div>
                    <CardActions recipe={r} imageUrl={url} />
                  </>
                }
              />
            )
          })}
        </div>
      )}
      {recipes.length > 0 && <p className="mt-8 text-xs text-muted-foreground">{t('ai.disclaimer')}</p>}
    </div>
  )
}
