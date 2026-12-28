import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, useLayoutEffect, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Footer } from '@/components/layout/Footer'
import { GateModal } from '@/components/layout/GateModal'
import { Header } from '@/components/layout/Header'
import { OfflineBanner } from '@/components/layout/OfflineBanner'
import { SelectionBar } from '@/components/layout/SelectionBar'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/state/auth'
import { SelectionProvider } from '@/state/selection'
import Landing from '@/pages/Landing'
import { RecipePage } from '@/pages/routes'

const AuthPage = lazy(() => import('@/pages/AuthPage'))
const SearchPage = lazy(() => import('@/pages/SearchPage'))
const CookMode = lazy(() => import('@/pages/CookMode'))
const CookWithPage = lazy(() => import('@/pages/CookWithPage'))
const ShoppingListPage = lazy(() => import('@/pages/ShoppingListPage'))
const SavedListPage = lazy(() => import('@/pages/SavedListPage'))
const PrivacyPage = lazy(() => import('@/pages/PrivacyPage'))
const FavouritesPage = lazy(() => import('@/pages/FavouritesPage'))
const PlannerPage = lazy(() => import('@/pages/PlannerPage'))
const PlanPage = lazy(() => import('@/pages/PlanPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const NotFound = lazy(() => import('@/pages/NotFound'))

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
})

// Every new page starts at the top. On the home page every visit counts, the logo clicked while
// already there included. A layout effect, so the page is at the top before its motion measures.
function ScrollTop() {
  const { pathname, key } = useLocation()
  const page = pathname === '/' ? key : pathname
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [page])
  return null
}

// The home page mounts fresh on every visit, so its intro and scroll animations play each time,
// as they do after a refresh.
function Home() {
  const { key } = useLocation()
  return <Landing key={key} />
}

function PageFallback() {
  return (
    <div className="container-page space-y-4 py-10">
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  )
}

function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const bare = pathname.endsWith('/cook')
  return (
    <div className="flex min-h-svh flex-col">
      {!bare && <Header />}
      <OfflineBanner />
      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>{children}</Suspense>
      </main>
      {!bare && <Footer />}
      <SelectionBar />
      <GateModal />
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <SelectionProvider>
            <TooltipProvider delayDuration={200}>
              <ScrollTop />
              <Shell>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/recipe/:id" element={<RecipePage />} />
                  <Route path="/recipe/:id/cook" element={<CookMode />} />
                  <Route path="/cook-with" element={<CookWithPage />} />
                  <Route path="/list" element={<ShoppingListPage />} />
                  <Route path="/list/:id" element={<SavedListPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/favourites" element={<FavouritesPage />} />
                  <Route path="/planner" element={<PlannerPage />} />
                  <Route path="/planner/:id" element={<PlanPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Shell>
              <Toaster position="top-center" richColors closeButton />
            </TooltipProvider>
          </SelectionProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
