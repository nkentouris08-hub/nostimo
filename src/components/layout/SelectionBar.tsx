import { ChefHat, ShoppingBasket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useSelection } from '@/state/selection'

// Floating "Cooking selection (n)" bar. Hidden on the list builder itself and in cook mode.
export function SelectionBar() {
  const { t } = useTranslation()
  const { items } = useSelection()
  const { pathname } = useLocation()
  if (!items.length || pathname.startsWith('/list') || pathname.includes('/cook')) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-full border bg-background/95 p-2 pl-4 shadow-[0_12px_40px_-12px_oklch(0.3_0.02_50/0.35)] backdrop-blur animate-in slide-in-from-bottom-4 fade-in">
        <ChefHat className="size-5 shrink-0 text-primary" />
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate text-sm font-medium">{t('selection.bar', { count: items.length })}</span>
          <div className="hidden -space-x-2 sm:flex">
            {items.slice(0, 3).map((i) =>
              i.image_url ? <img key={i.recipe_id} src={i.image_url} alt="" className="size-7 rounded-full border-2 border-background object-cover" /> : null,
            )}
          </div>
        </div>
        <Button asChild size="default">
          <Link to="/list">
            <ShoppingBasket />
            <span className="hidden sm:inline">{t('selection.build')}</span>
            <span className="sm:hidden">{t('nav.shopping_list')}</span>
          </Link>
        </Button>
      </div>
    </div>
  )
}
