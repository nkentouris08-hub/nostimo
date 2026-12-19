import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/i18n'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/state/auth'

// Favourite recipe ids for the logged-in user. Guests get an empty set.
export function useFavouriteIds() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['favourite-ids', user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from('favorites').select('recipe_id')
      if (error) throw error
      return new Set((data ?? []).map((r) => r.recipe_id as string))
    },
  })
}

export function useToggleFavourite() {
  const { user, requireUser } = useAuth()
  const qc = useQueryClient()
  const key = ['favourite-ids', user?.id]
  const m = useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      if (!user) return
      const q = on
        ? supabase.from('favorites').insert({ user_id: user.id, recipe_id: id })
        : supabase.from('favorites').delete().eq('user_id', user.id).eq('recipe_id', id)
      const { error } = await q
      if (error && error.code !== '23505') throw error
    },
    onMutate: ({ id, on }) => {
      const prev = qc.getQueryData<Set<string>>(key)
      const next = new Set(prev ?? [])
      if (on) next.add(id)
      else next.delete(id)
      qc.setQueryData(key, next)
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      qc.setQueryData(key, ctx?.prev)
      toast.error(i18n.t('common.error_generic'))
    },
    onSuccess: (_d, { on }) => {
      toast.success(i18n.t(on ? 'recipe.saved' : 'recipe.unsaved'))
      qc.invalidateQueries({ queryKey: ['favourites'] })
    },
  })
  return (id: string, currentlyOn: boolean) => {
    if (!requireUser('save')) return
    m.mutate({ id, on: !currentlyOn })
  }
}
