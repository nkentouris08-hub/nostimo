import { useQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { RequireUser } from '@/components/auth/RequireUser'
import { CardActions } from '@/components/recipe/CardActions'
import { RecipeCard, RecipeCardSkeleton } from '@/components/recipe/RecipeCard'
import { Button } from '@/components/ui/button'
import { FULL_SELECT, sortParts } from '@/lib/api'
import { currentLang, localise } from '@/lib/translate'
import { supabase } from '@/lib/supabase'
import type { RecipeFull } from '@/lib/types'
import { useAuth } from '@/state/auth'

function Favourites() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const q = useQuery({
    queryKey: ['favourites', user?.id, currentLang()],
    queryFn: async () => {
      const { data, error } = await supabase.from('favorites').select(`created_at, recipes(${FULL_SELECT})`).order('created_at', { ascending: false })
      if (error) throw error
      return localise((data ?? []).map((f) => f.recipes as unknown as RecipeFull).filter(Boolean).map(sortParts))
    },
    placeholderData: (prev) => prev,
  })
  return (
    <div className="container-page pb-28 pt-6 sm:pt-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t('favourites.title')}</h1>
      {q.isLoading && <div className="mt-8 grid gap-5 md:grid-cols-3">{[0, 1, 2].map((i) => <RecipeCardSkeleton key={i} />)}</div>}
      {q.data && !q.data.length && (
        <div className="mx-auto mt-14 flex max-w-md flex-col items-center text-center">
          <div className="grid size-14 place-items-center rounded-full bg-terracotta-soft text-primary"><Heart className="size-6" /></div>
          <h2 className="mt-4 text-xl font-semibold">{t('favourites.empty_title')}</h2>
          <p className="mt-2 text-muted-foreground">{t('favourites.empty_body')}</p>
          <Button asChild className="mt-6"><Link to="/search">{t('nav.search')}</Link></Button>
        </div>
      )}
      {!!q.data?.length && (
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {q.data.map((r) => <RecipeCard key={r.id} recipe={r} extra={<CardActions recipe={r} />} />)}
        </div>
      )}
    </div>
  )
}

export default function FavouritesPage() {
  return <RequireUser><Favourites /></RequireUser>
}
