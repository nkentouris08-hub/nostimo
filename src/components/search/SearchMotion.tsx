import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { useRef, type RefObject } from 'react'

gsap.registerPlugin(useGSAP, Flip)

export type SearchMotionApi = { beforeSort: () => void }

const moving = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches

// Motion for the search results. SearchPage.tsx loads this file lazily while the AI works.
//   order   changes when the sort changes: the cards slide to their new places (GSAP Flip).
//           SearchPage calls apiRef.beforeSort() first, so Flip knows where they started.
export default function SearchMotion({ root, order, apiRef }: { root: RefObject<HTMLElement | null>; order: string; apiRef: RefObject<SearchMotionApi | null> }) {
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
