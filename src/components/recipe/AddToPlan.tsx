import { useQueryClient } from '@tanstack/react-query'
import { CalendarPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MEAL_SLOTS } from '@/config'
import { dayDate, useMyPlans } from '@/lib/plans'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/state/auth'

// Puts this recipe into a day and meal of one of the user's plans (replacing what was there).
export function AddToPlan({ recipeId }: { recipeId: string }) {
  const { t, i18n } = useTranslation()
  const { user, requireUser } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const plans = useMyPlans(user?.id)
  const [open, setOpen] = useState(false)
  const [planId, setPlanId] = useState('')
  const [day, setDay] = useState('0')
  const [slot, setSlot] = useState<string>('dinner')
  const plan = plans.data?.find((p) => p.id === planId)
  const days = plan?.period === 'monthly' ? 30 : 7
  const fmt = new Intl.DateTimeFormat(i18n.resolvedLanguage === 'en' ? 'en-IE' : 'el-GR', { weekday: 'short', day: 'numeric', month: 'numeric' })

  useEffect(() => {
    if (!planId && plans.data?.length) setPlanId(plans.data[0].id)
  }, [plans.data, planId])

  const start = () => {
    if (!requireUser('save')) return
    if (plans.data && !plans.data.length) {
      toast(t('recipe.no_plan'), { action: { label: t('planner.new'), onClick: () => navigate('/planner') } })
      return
    }
    setOpen(true)
  }

  const save = async () => {
    const { error } = await supabase
      .from('meal_plan_entries')
      .upsert({ meal_plan_id: planId, day_index: Number(day), meal_slot: slot, recipe_id: recipeId, servings: 1 }, { onConflict: 'meal_plan_id,day_index,meal_slot' })
    if (error) return toast.error(t('common.error_generic'))
    qc.invalidateQueries({ queryKey: ['plan', planId] })
    setOpen(false)
    toast.success(t('recipe.added_to_plan'), { action: { label: t('planner.title'), onClick: () => navigate(`/planner/${planId}`) } })
  }

  return (
    <>
      <Button variant="outline" size="lg" onClick={start}><CalendarPlus />{t('recipe.add_to_plan')}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('recipe.add_to_plan')}</DialogTitle>
            <DialogDescription className="sr-only">{t('recipe.add_to_plan')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('planner.my_plans')}</Label>
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger className="h-11 w-full rounded-2xl"><SelectValue /></SelectTrigger>
                <SelectContent>{plans.data?.map((p) => <SelectItem key={p.id} value={p.id}>{p.title ?? t(`planner.${p.period}`)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t('common.day')}</Label>
                <Select value={day} onValueChange={setDay}>
                  <SelectTrigger className="h-11 w-full rounded-2xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {plan && Array.from({ length: days }, (_, i) => <SelectItem key={i} value={String(i)}>{fmt.format(dayDate(plan.start_date, i))}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t('recipe.meal')}</Label>
                <Select value={slot} onValueChange={setSlot}>
                  <SelectTrigger className="h-11 w-full rounded-2xl"><SelectValue /></SelectTrigger>
                  <SelectContent>{MEAL_SLOTS.map((s) => <SelectItem key={s} value={s}>{t(`slots.${s}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={save} disabled={!planId}>{t('common.add')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
