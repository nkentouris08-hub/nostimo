import type { Session, User } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

type GateReason = 'save' | 'limit'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  gate: GateReason | null
  // Opens the sign-up modal. Returns true if the user is already logged in, so callers can do `if (!requireUser()) return`.
  requireUser: (reason?: GateReason) => boolean
  openGate: (reason: GateReason) => void
  closeGate: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [gate, setGate] = useState<GateReason | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    }).catch(() => setLoading(false))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const user = session?.user ?? null
  const requireUser = useCallback(
    (reason: GateReason = 'save') => {
      if (user) return true
      setGate(reason)
      return false
    },
    [user],
  )

  const value = useMemo<AuthState>(
    () => ({
      user,
      session,
      loading,
      gate,
      requireUser,
      openGate: setGate,
      closeGate: () => setGate(null),
      signOut: async () => {
        await supabase.auth.signOut()
        // Offline copies of saved lists belong to this account: don't leave them on a shared device.
        for (const k of Object.keys(localStorage)) if (k.startsWith('nostimo.list')) localStorage.removeItem(k)
      },
    }),
    [user, session, loading, gate, requireUser],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
