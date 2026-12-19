import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="space-y-4">
        <p className="font-heading text-7xl font-semibold text-primary">404</p>
        <h1 className="text-2xl font-semibold">{t('common.not_found_title')}</h1>
        <p className="text-muted-foreground">{t('common.not_found_body')}</p>
        <Button asChild>
          <Link to="/">{t('common.go_home')}</Link>
        </Button>
      </div>
    </div>
  )
}
