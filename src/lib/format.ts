import i18n from '@/i18n'

const locale = () => (i18n.resolvedLanguage === 'en' ? 'en-IE' : 'el-GR')

export const eur = (n: number | null | undefined) =>
  n == null || Number.isNaN(n)
    ? '–'
    : new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n)

export const num = (n: number, digits = 0) =>
  new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(n)

export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'numeric' }).format(new Date(iso))

// Recipe quantities: show 0.5 as ½ etc. Keep everything else short.
export function qty(n: number, unit: string) {
  const fractions: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }
  const whole = Math.floor(n)
  const rest = Math.round((n - whole) * 100) / 100
  let s: string
  if (['g', 'ml'].includes(unit)) s = num(Math.round(n / 5) * 5 || n)
  else if (fractions[String(rest)]) s = (whole ? whole : '') + fractions[String(rest)]
  else s = num(n, 1)
  return `${s} ${unitLabel(unit, n)}`.trim()
}

// Units are stored in English; Greek readers get Greek abbreviations.
const EL_UNITS: Record<string, string> = { pcs: 'τεμ.', pc: 'τεμ.', piece: 'τεμ.', clove: 'σκελ.', tbsp: 'κ.σ.', tsp: 'κ.γ.', bunch: 'ματσ.', cup: 'φλ.', pinch: 'πρέζα', slice: 'φέτ.', can: 'κονσ.' }
const EN_SINGULAR: Record<string, string> = { pcs: 'pc', cloves: 'clove' }
export function unitLabel(unit: string, n: number) {
  const u = unit.toLowerCase()
  if (i18n.resolvedLanguage !== 'en') return EL_UNITS[u] ?? unit
  if (n === 1 && EN_SINGULAR[u]) return EN_SINGULAR[u]
  if (n !== 1 && ['clove', 'bunch'].includes(u)) return u === 'bunch' ? 'bunches' : 'cloves'
  return unit
}
