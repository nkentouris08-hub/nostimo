import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { APP_NAME } from '@/config'
import { Logo } from './Logo'

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="mt-24 border-t bg-muted/50">
      <div className="container-page grid gap-8 py-12 text-sm sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-muted-foreground">{t('footer.tagline')}</p>
        </div>
        <nav className="flex flex-col gap-2 text-muted-foreground">
          <Link to="/search" className="hover:text-foreground">{t('nav.search')}</Link>
          <Link to="/cook-with" className="hover:text-foreground">{t('nav.cook_with')}</Link>
          <Link to="/list" className="hover:text-foreground">{t('nav.shopping_list')}</Link>
          <Link to="/planner" className="hover:text-foreground">{t('nav.planner')}</Link>
        </nav>
        <div className="space-y-2 text-muted-foreground">
          <p>{t('ai.disclaimer')}</p>
          <p>{t('footer.data')}</p>
        </div>
      </div>
      <div className="container-page flex flex-wrap justify-between gap-2 border-t py-5 text-xs text-muted-foreground">
        <span>© {new Date().getFullYear()} {APP_NAME}</span>
        <span className="flex gap-4">
          <Link to="/privacy" className="hover:text-foreground">{t('footer.privacy')}</Link>
          <span>{t('footer.made')}</span>
        </span>
      </div>
    </footer>
  )
}
