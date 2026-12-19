import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/state/auth'

// The friendly sign-up modal for gated actions and for the guest AI limit.
export function GateModal() {
  const { t } = useTranslation()
  const { gate, closeGate } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const go = () => {
    closeGate()
    navigate(`/auth?mode=signup&next=${encodeURIComponent(location.pathname + location.search)}`)
  }

  return (
    <Dialog open={gate !== null} onOpenChange={(o) => !o && closeGate()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 grid size-12 place-items-center rounded-full bg-terracotta-soft text-primary">
            <Sparkles className="size-5" />
          </div>
          <DialogTitle className="text-xl">{gate === 'limit' ? t('gate.limit_title') : t('gate.title')}</DialogTitle>
          <DialogDescription className="text-base">{gate === 'limit' ? t('gate.limit_body') : t('gate.body')}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={closeGate}>
            {t('gate.later')}
          </Button>
          <Button onClick={go}>{t('gate.cta')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
