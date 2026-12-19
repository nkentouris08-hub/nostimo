import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Heart, LogOut, ShoppingBasket, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { RequireUser } from '@/components/auth/RequireUser'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/state/auth'

const count = async (table: string) => {
  const { count: n } = await supabase.from(table).select('*', { count: 'exact', head: true })
  return n ?? 0
}

function Profile() {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const profile = useQuery({
    queryKey: ['profile', user!.id],
    queryFn: async () => (await supabase.from('profiles').select('display_name,language').eq('id', user!.id).maybeSingle()).data,
  })
  const counts = useQuery({
    queryKey: ['profile-counts', user!.id],
    queryFn: async () => ({ favs: await count('favorites'), lists: await count('shopping_lists'), plans: await count('meal_plans') }),
  })
  const [name, setName] = useState('')
  useEffect(() => {
    if (profile.data?.display_name) setName(profile.data.display_name)
  }, [profile.data])

  const saveName = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('profiles').update({ display_name: name.trim() || null }).eq('id', user!.id)
      if (error) throw error
    },
    onSuccess: () => toast.success(t('profile.updated')),
    onError: () => toast.error(t('common.error_generic')),
  })

  // Deletes everything the user made. The login itself stays (removing it needs a server-side admin call).
  const wipe = useMutation({
    mutationFn: async () => {
      for (const table of ['favorites', 'ratings', 'shopping_lists', 'meal_plans']) {
        const { error } = await supabase.from(table).delete().eq('user_id', user!.id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success(t('common.deleted'))
    },
    onError: () => toast.error(t('common.error_generic')),
  })

  const stats = [
    { to: '/favourites', icon: Heart, label: t('profile.saved_recipes'), n: counts.data?.favs },
    { to: '/list', icon: ShoppingBasket, label: t('profile.saved_lists'), n: counts.data?.lists },
    { to: '/planner', icon: CalendarDays, label: t('profile.saved_plans'), n: counts.data?.plans },
  ]

  return (
    <div className="container-page max-w-3xl pb-28 pt-6 sm:pt-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t('profile.title')}</h1>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.to} to={s.to} className="lift rounded-3xl border bg-card p-5">
            <s.icon className="size-5 text-primary" />
            <p className="mt-3 text-3xl font-semibold tabular-nums">{s.n ?? '–'}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Link>
        ))}
      </div>

      <section className="mt-10 space-y-5 rounded-3xl border bg-card p-6">
        <h2 className="text-lg font-semibold">{t('profile.account')}</h2>
        <div className="space-y-1.5">
          <Label>{t('profile.email')}</Label>
          <p className="text-muted-foreground">{user!.email}</p>
        </div>
        <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); saveName.mutate() }}>
          <Label htmlFor="name">{t('profile.display_name')}</Label>
          <div className="flex gap-2">
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-10 rounded-full" />
            <Button type="submit" variant="outline" disabled={saveName.isPending}>{t('common.save')}</Button>
          </div>
        </form>
        <div className="flex items-center justify-between">
          <Label>{t('profile.language')}</Label>
          <LanguageSwitcher />
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="outline" onClick={async () => { await signOut(); navigate('/') }}><LogOut />{t('nav.logout')}</Button>
        <Button variant="ghost" className="text-destructive" disabled={wipe.isPending} onClick={() => confirm(t('profile.delete_confirm')) && wipe.mutate()}>
          <Trash2 />{t('profile.delete_account')}
        </Button>
      </div>
    </div>
  )
}

export default function ProfilePage() {
  return <RequireUser><Profile /></RequireUser>
}
