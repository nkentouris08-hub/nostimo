import { ChefHat, Search, Users, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OCCASIONS } from '@/config'
import { cn } from '@/lib/utils'

export interface CoreSearch {
  budget: number
  occasion: string
  people: number
  dish?: string | null
}

// The search: an optional dish ("carbonara") over budget €, people and occasion. Big on the landing page, compact on results.
// With a dish, the three results are that dish at three price levels; without one, three different dishes.
export function SearchBar({ initial, onSubmit, size = 'lg', busy }: { initial?: Partial<CoreSearch>; onSubmit: (v: CoreSearch) => void; size?: 'lg' | 'md'; busy?: boolean }) {
  const { t } = useTranslation()
  const [dish, setDish] = useState(initial?.dish ?? '')
  const [budget, setBudget] = useState(initial?.budget ? String(initial.budget) : '')
  const [occasion, setOccasion] = useState(initial?.occasion ?? 'everyday')
  const [people, setPeople] = useState(String(initial?.people ?? 2))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const b = Number(budget.replace(',', '.'))
    const p = Number(people)
    if (!(b >= 3 && b <= 500)) return toast.error(t('search.invalid_budget'))
    if (!(p >= 1 && p <= 20)) return toast.error(t('search.invalid_people'))
    onSubmit({ budget: b, occasion, people: p, dish: dish.trim() || null })
  }

  const lg = size === 'lg'
  const field = cn('flex flex-col justify-center gap-0.5 px-4', lg ? 'py-2.5' : 'py-1.5')
  const label = 'text-[11px] font-medium uppercase tracking-wide text-muted-foreground'

  return (
    <form onSubmit={submit} className="w-full overflow-hidden rounded-3xl border bg-background shadow-[0_18px_50px_-24px_oklch(0.3_0.03_50/0.35)]">
      <label className={cn('flex items-center gap-3 border-b px-4', lg ? 'py-3' : 'py-2')}>
        <ChefHat className={cn('shrink-0 text-primary', lg ? 'size-5' : 'size-4')} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={label}>{t('search.dish')}</span>
          <input
            value={dish}
            maxLength={60}
            enterKeyHint="search"
            onChange={(e) => setDish(e.target.value)}
            placeholder={t('search.dish_placeholder')}
            aria-label={t('search.dish')}
            className={cn('w-full min-w-0 bg-transparent font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground/60', lg ? 'text-lg' : 'text-base')}
          />
        </span>
        {dish && (
          <button type="button" onClick={() => setDish('')} aria-label={t('search.dish_clear')} className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="size-4" />
          </button>
        )}
      </label>

      <div className={cn('grid grid-cols-2 sm:flex sm:items-stretch', lg ? 'sm:p-1.5' : 'sm:p-1')}>
        <label className={cn(field, 'border-b sm:w-32 sm:shrink-0 sm:border-b-0 sm:border-r')}>
          <span className={label}>{t('search.budget')}</span>
          <span className="flex items-center gap-1">
            <input
              inputMode="decimal"
              value={budget}
              onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ''))}
              placeholder={t('search.budget_placeholder')}
              aria-label={t('search.budget')}
              className={cn('w-full min-w-0 bg-transparent font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground/60', lg ? 'text-lg' : 'text-base')}
            />
            <span className="font-semibold text-muted-foreground">€</span>
          </span>
        </label>

        <label className={cn(field, 'border-b border-l sm:w-24 sm:shrink-0 sm:border-b-0 sm:border-l-0 sm:border-r')}>
          <span className={label}>{t('search.people')}</span>
          <span className="flex items-center gap-1.5">
            <Users className="size-4 text-muted-foreground" />
            <input
              inputMode="numeric"
              value={people}
              onChange={(e) => setPeople(e.target.value.replace(/\D/g, '').slice(0, 2))}
              aria-label={t('search.people')}
              className={cn('w-full min-w-0 bg-transparent font-semibold outline-none', lg ? 'text-lg' : 'text-base')}
            />
          </span>
        </label>

        <div className={cn(field, 'col-span-2 sm:min-w-0 sm:flex-1')}>
          <span className={label}>{t('search.occasion')}</span>
          <Select value={occasion} onValueChange={setOccasion}>
            <SelectTrigger aria-label={t('search.occasion')} className={cn('h-auto w-full border-0 p-0 font-semibold shadow-none focus-visible:ring-0', lg ? 'text-lg' : 'text-base')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OCCASIONS.map((o) => (
                <SelectItem key={o} value={o}>
                  {t(`occasions.${o}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="col-span-2 p-2 sm:p-0">
          <Button type="submit" size={lg ? 'lg' : 'default'} className={cn('w-full sm:h-full', lg ? 'sm:px-7' : 'sm:px-5')} disabled={busy}>
            <Search />
            {t('search.submit')}
          </Button>
        </div>
      </div>
    </form>
  )
}
