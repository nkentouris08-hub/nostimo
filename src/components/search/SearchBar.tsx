import { ChefHat, ChevronDown, Search, Users, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OCCASIONS } from '@/config'
import { suggestDishes, type Suggestion } from '@/lib/dishes'
import { cn } from '@/lib/utils'
import { WheelPicker } from './WheelPicker'

export interface CoreSearch {
  budget: number
  occasion: string
  people: number
  dish?: string | null
}

const PEOPLE = Array.from({ length: 20 }, (_, i) => i + 1)

// The search: an optional dish ("carbonara", with suggestions as you type) over budget €, people (a drum picker) and occasion.
// Big on the landing page, compact on results. With a dish, the three results are that dish at three price levels.
export function SearchBar({ initial, onSubmit, size = 'lg', busy }: { initial?: Partial<CoreSearch>; onSubmit: (v: CoreSearch) => void; size?: 'lg' | 'md'; busy?: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage === 'en' ? 'en' : 'el'
  const [dish, setDish] = useState(initial?.dish ?? '')
  const [budget, setBudget] = useState(initial?.budget ? String(initial.budget) : '')
  const [occasion, setOccasion] = useState(initial?.occasion ?? 'everyday')
  const [people, setPeople] = useState(Math.min(20, Math.max(1, initial?.people ?? 2)))
  const [peopleOpen, setPeopleOpen] = useState(false)
  const budgetRef = useRef<HTMLInputElement>(null)

  // Dish suggestions
  const [listOpen, setListOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const suggestions = useMemo(() => suggestDishes(dish, lang), [dish, lang])
  const exact = suggestions.length === 1 && suggestions[0].label.toLowerCase() === dish.trim().toLowerCase()
  const showList = listOpen && suggestions.length > 0 && !exact

  const choose = (label: string) => {
    setDish(label)
    setListOpen(false)
    setActive(-1)
    if (!budget) budgetRef.current?.focus()
  }

  const onDishKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showList) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const n = suggestions.length
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      choose(suggestions[active].label)
    } else if (e.key === 'Escape') {
      setListOpen(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const b = Number(budget.replace(',', '.'))
    if (!(b >= 3 && b <= 500)) return toast.error(t('search.invalid_budget'))
    onSubmit({ budget: b, occasion, people, dish: dish.trim() || null })
  }

  const lg = size === 'lg'
  const field = cn('flex flex-col justify-center gap-0.5 px-4', lg ? 'py-2.5' : 'py-1.5')
  const label = 'text-[11px] font-medium uppercase tracking-wide text-muted-foreground'

  return (
    <form onSubmit={submit} className="w-full rounded-3xl border bg-background shadow-[0_18px_50px_-24px_oklch(0.3_0.03_50/0.35)]">
      <div className="relative">
        <label className={cn('flex items-center gap-3 border-b px-4', lg ? 'py-3' : 'py-2')}>
          <ChefHat className={cn('shrink-0 text-primary', lg ? 'size-5' : 'size-4')} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className={label}>{t('search.dish')}</span>
            <input
              value={dish}
              maxLength={60}
              enterKeyHint="search"
              autoComplete="off"
              role="combobox"
              aria-expanded={showList}
              aria-controls="dish-suggestions"
              aria-autocomplete="list"
              aria-activedescendant={showList && active >= 0 ? `dish-opt-${active}` : undefined}
              onChange={(e) => {
                setDish(e.target.value)
                setListOpen(true)
                setActive(-1)
              }}
              onFocus={() => setListOpen(true)}
              onBlur={() => window.setTimeout(() => setListOpen(false), 120)}
              onKeyDown={onDishKey}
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

        {showList && (
          <ul id="dish-suggestions" role="listbox" aria-label={t('search.dish')} className="absolute inset-x-2 top-full z-40 mt-1 overflow-hidden rounded-2xl border bg-popover p-1 shadow-xl">
            {suggestions.map((s, i) => (
              <li
                key={s.label}
                id={`dish-opt-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: it fires before the input loses focus
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(s.label)
                }}
                onMouseEnter={() => setActive(i)}
                className={cn('flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[15px]', i === active && 'bg-muted')}
              >
                <Search className="size-3.5 shrink-0 text-muted-foreground" />
                <Highlighted s={s} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={cn('grid grid-cols-2 sm:flex sm:items-stretch', lg ? 'sm:p-1.5' : 'sm:p-1')}>
        <label className={cn(field, 'border-b sm:w-32 sm:shrink-0 sm:border-b-0 sm:border-r')}>
          <span className={label}>{t('search.budget')}</span>
          <span className="flex items-center gap-1">
            <input
              ref={budgetRef}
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

        <Popover open={peopleOpen} onOpenChange={setPeopleOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label={`${t('search.people')}: ${people}`} className={cn(field, 'border-b border-l text-left sm:w-28 sm:shrink-0 sm:border-b-0 sm:border-l-0 sm:border-r')}>
              <span className={label}>{t('search.people')}</span>
              <span className="flex items-center gap-1.5">
                <Users className="size-4 text-muted-foreground" />
                <span className={cn('font-semibold tabular-nums', lg ? 'text-lg' : 'text-base')}>{people}</span>
                <ChevronDown className="ml-auto size-4 text-muted-foreground" />
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-52 p-2">
            <WheelPicker
              values={PEOPLE}
              value={people}
              onChange={setPeople}
              unit={t('common.people', { count: people }).replace(/^\d+\s*/, '')}
              label={t('search.people')}
            />
            <Button type="button" size="sm" className="mt-2 w-full" onClick={() => setPeopleOpen(false)}>
              {t('common.done')}
            </Button>
          </PopoverContent>
        </Popover>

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

// The typed part in bold, like a browser's address bar.
function Highlighted({ s }: { s: Suggestion }) {
  if (s.start < 0) return <span>{s.label}</span>
  return (
    <span>
      {s.label.slice(0, s.start)}
      <strong className="font-semibold">{s.label.slice(s.start, s.start + s.length)}</strong>
      <span className="text-muted-foreground">{s.label.slice(s.start + s.length)}</span>
    </span>
  )
}
