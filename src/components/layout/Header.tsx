import { Menu, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { APP_NAME } from '@/config'
import { cn } from '@/lib/utils'
import { useAuth } from '@/state/auth'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Logo } from './Logo'

const links = [
  { to: '/search', key: 'nav.search' },
  { to: '/cook-with', key: 'nav.cook_with' },
  { to: '/list', key: 'nav.shopping_list' },
  { to: '/planner', key: 'nav.planner' },
]

export function Header() {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const out = async () => {
    await signOut()
    toast(t('auth.logged_out'))
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-16 items-center gap-4">
        <Link to="/" className="flex items-center gap-2" aria-label={APP_NAME}>
          <Logo />
        </Link>

        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="main">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground',
                  isActive && 'bg-accent text-foreground',
                )
              }
            >
              {t(l.key)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <Button asChild variant="ghost" size="icon" aria-label={t('nav.profile')} className="hidden sm:inline-flex">
              <Link to="/profile">
                <UserRound />
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="hidden sm:inline-flex">
              <Link to="/auth">{t('nav.login')}</Link>
            </Button>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t('nav.menu')}>
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="text-left">
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4" aria-label="mobile">
                {[...links, ...(user ? [{ to: '/favourites', key: 'nav.favourites' }, { to: '/profile', key: 'nav.profile' }] : [])].map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn('rounded-xl px-3 py-3 text-base', isActive ? 'bg-accent font-medium' : 'text-muted-foreground')
                    }
                  >
                    {t(l.key)}
                  </NavLink>
                ))}
                <div className="my-3 border-t" />
                {user ? (
                  <Button variant="outline" onClick={() => { setOpen(false); out() }}>
                    {t('nav.logout')}
                  </Button>
                ) : (
                  <Button asChild onClick={() => setOpen(false)}>
                    <Link to="/auth">{t('nav.login')}</Link>
                  </Button>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
