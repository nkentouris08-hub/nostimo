import { useTranslation } from 'react-i18next'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CUISINES, DIETS } from '@/config'
import { cn } from '@/lib/utils'
import { ChipInput } from './ChipInput'

export interface ExtraFilters {
  diets: string[]
  exclusions: string[]
  max_minutes: number | null
  cuisine: string | null
  have: string[]
}

export const emptyExtras: ExtraFilters = { diets: [], exclusions: [], max_minutes: null, cuisine: null, have: [] }

const TIMES = [20, 30, 45, 60, 90]

export function FiltersPanel({ value, onChange, showHave = true }: { value: ExtraFilters; onChange: (v: ExtraFilters) => void; showHave?: boolean }) {
  const { t } = useTranslation()
  const set = <K extends keyof ExtraFilters>(k: K, v: ExtraFilters[K]) => onChange({ ...value, [k]: v })
  const toggleDiet = (d: string) => set('diets', value.diets.includes(d) ? value.diets.filter((x) => x !== d) : [...value.diets, d])

  return (
    <div className="space-y-6">
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-sm font-medium">{t('search.diet')}</legend>
        <div className="flex flex-wrap gap-2">
          {DIETS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={value.diets.includes(d)}
              onClick={() => toggleDiet(d)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm transition-colors',
                value.diets.includes(d) ? 'border-primary bg-terracotta-soft text-primary' : 'hover:bg-accent',
              )}
            >
              {t(`diets.${d}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label>{t('search.allergies')}</Label>
        <ChipInput value={value.exclusions} onChange={(v) => set('exclusions', v)} placeholder={t('search.allergies_placeholder')} label={t('search.allergies')} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{t('search.max_time')}</Label>
          <Select value={value.max_minutes ? String(value.max_minutes) : 'any'} onValueChange={(v) => set('max_minutes', v === 'any' ? null : Number(v))}>
            <SelectTrigger className="h-11 w-full rounded-2xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">{t('search.any_time')}</SelectItem>
              {TIMES.map((m) => <SelectItem key={m} value={String(m)}>≤ {t('common.minutes', { count: m })}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t('search.cuisine')}</Label>
          <Select value={value.cuisine ?? 'any'} onValueChange={(v) => set('cuisine', v === 'any' ? null : v)}>
            <SelectTrigger className="h-11 w-full rounded-2xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">{t('search.any_cuisine')}</SelectItem>
              {CUISINES.map((c) => <SelectItem key={c} value={c}>{t(`cuisines.${c}`)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {showHave && (
        <div className="space-y-2">
          <Label>{t('search.have')}</Label>
          <ChipInput value={value.have} onChange={(v) => set('have', v)} placeholder={t('search.have_placeholder')} label={t('search.have')} />
        </div>
      )}
    </div>
  )
}

export const countExtras = (v: ExtraFilters) => v.diets.length + v.exclusions.length + (v.max_minutes ? 1 : 0) + (v.cuisine ? 1 : 0) + v.have.length
