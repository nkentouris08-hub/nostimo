import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { useRef, type RefObject } from 'react'
import { SETTLED } from '@/lib/motion'

gsap.registerPlugin(useGSAP, Flip)

export type SearchMotionApi = { beforeSort: () => void }

const moving = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches

// Motion for the search results. SearchPage.tsx loads this file lazily while the AI works.
//   reveal  changes when new results arrive: the three cards fade and rise together, once,
//           and their budget bars fill together. 0 while loading. Results that are already
//           there when this mounts (coming back to the page) just show.
//   order   changes when the sort changes: the cards slide to their new places (GSAP Flip).
//           SearchPage calls apiRef.beforeSort() first, so Flip knows where they started.
export default function SearchMotion({ root, reveal, order, apiRef }: { root: RefObject<HTMLElement | null>; reveal: number; order: string; apiRef: RefObject<SearchMotionApi | null> }) {
  const shown = useRef(reveal)
  const sorted = useRef(order)
  const before = useRef<Flip.FlipState | null>(null)

  const { contextSafe } = useGSAP({ scope: root })

  useGSAP(
    () => {
      apiRef.current = { beforeSort: contextSafe(() => void (before.current = moving() ? Flip.getState(gsap.utils.toArray('article', root.current)) : null)) }
      return () => void (apiRef.current = null)
    },
    { scope: root },
  )

  useGSAP(
    () => {
      if (reveal === shown.current) return
      shown.current = reveal
      if (!reveal || !moving()) return
      gsap.from(gsap.utils.toArray('article', root.current), { autoAlpha: 0, y: 18, duration: 0.55, ease: 'power2.out', clearProps: SETTLED })
      gsap.from(gsap.utils.toArray('[data-anim="meter"]', root.current), { scaleX: 0, duration: 0.8, delay: 0.25, ease: 'power2.out', clearProps: 'transform' })
    },
    { dependencies: [reveal], scope: root },
  )

  useGSAP(
    () => {
      if (order === sorted.current) return
      sorted.current = order
      const state = before.current
      before.current = null
      if (state) Flip.from(state, { duration: 0.6, ease: 'power2.inOut', stagger: 0.04, absolute: false })
    },
    { dependencies: [order], scope: root },
  )

  return null
}
