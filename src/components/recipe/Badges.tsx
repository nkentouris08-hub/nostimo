import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { CostTier } from '@/config'
import { shortDate } from '@/lib/format'
import type { PriceSource } from '@/lib/types'
import { cn } from '@/lib/utils'

// "Real price" (solid) or "Estimate" (dashed outline). Every price in the UI carries one.
export function PriceLabel({ source, date, className }: { source: PriceSource; date?: string | null; className?: string }) {
  const { t } = useTranslation()
  const real = source === 'posokanei'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            'inline-flex cursor-help items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium leading-4',
            real ? 'bg-foreground text-background' : 'border border-dashed border-muted-foreground/60 text-muted-foreground',
            className,
          )}
        >
          {real ? (date ? t('price.real_dated', { date: shortDate(date) }) : t('price.real')) : t('price.estimate')}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">{real ? t('price.real_hint') : t('price.estimate_hint')}</TooltipContent>
    </Tooltip>
  )
}

// € / €€ / €€€ with the tier name.
export function TierBadge({ tier, className, compact }: { tier: CostTier; className?: string; compact?: boolean }) {
  const { t } = useTranslation()
  const n = tier === 'low' ? 1 : tier === 'medium' ? 2 : 3
  const top = tier === 'high' && !compact // the receipt's plain € marks stay plain
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium backdrop-blur',
        top ? 'border-primary bg-primary text-primary-foreground shadow-sm' : 'bg-background/90',
        className,
      )}
    >
      {top && <Sparkles className="size-3.5" />}
      <span className="tracking-tight">
        <span className={top ? undefined : 'text-primary'}>{'€'.repeat(n)}</span>
        <span className="text-muted-foreground/40">{'€'.repeat(3 - n)}</span>
      </span>
      {compact ? <span className="sr-only">{t(`tiers.${tier}`)}</span> : t(`tiers.${tier}`)}
    </span>
  )
}

// Mixed source label for totals: real if most of the value is real, else estimate.
export function totalSource(lines: { est_price: number; price_source: PriceSource }[]): PriceSource {
  const total = lines.reduce((s, l) => s + l.est_price, 0) || 1
  const real = lines.filter((l) => l.price_source === 'posokanei').reduce((s, l) => s + l.est_price, 0)
  return real / total >= 0.5 ? 'posokanei' : 'ai_estimate'
}
