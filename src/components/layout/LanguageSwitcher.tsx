import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'

// EL | EN pill. Switches live, remembers the choice locally, and on the profile when logged in.
export function LanguageSwitcher({ className }: { className?: string }) {
  const { i18n, t } = useTranslation()
  const { user } = useAuth()
  const current = i18n.resolvedLanguage === 'en' ? 'en' : 'el'

  const set = (lng: 'el' | 'en') => {
    if (lng === current) return
    i18n.changeLanguage(lng)
    if (user) supabase.from('profiles').update({ language: lng }).eq('id', user.id).then(() => {})
  }

  return (
    <div role="group" aria-label={t('nav.language')} className={cn('inline-flex rounded-full border p-0.5 text-xs font-medium', className)}>
      {(['el', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => set(l)}
          aria-pressed={current === l}
          className={cn(
            'rounded-full px-2.5 py-1.5 uppercase transition-colors',
            current === l ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {l === 'el' ? 'ΕΛ' : 'EN'}
        </button>
      ))}
    </div>
  )
}
