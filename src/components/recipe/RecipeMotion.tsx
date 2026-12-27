import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { RefObject } from 'react'
import { num } from '@/lib/format'
import { SETTLED } from '@/lib/motion'

gsap.registerPlugin(useGSAP, ScrollTrigger)

// Scroll motion for the recipe page. RecipePage.tsx loads this file lazily, once the store
// prices have settled, so every section is in place when it measures. The hero intro is plain
// CSS (index.css). Native scrolling stays: this is a page people use while they cook.
//
// Targets are marked in RecipePage.tsx with data-anim:
//   hero-img     the hero photo, drifts a little as the page scrolls away
//   rise         fades and rises in when it scrolls into view
//   receipt      the ingredient list, printed out top first; receipt-line are its rows
//   macro        a segment of the calorie split bar, grows from the left
//   bar          a store's price bar, grows from the left
//   step-dot     a step number, fills in when it passes the reading line
//   step-fill    the line from one step to the next, drawn as you scroll past it
// data-count="550" counts a number up from zero when it comes into view.
export default function RecipeMotion({ root }: { root: RefObject<HTMLElement | null> }) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const q = gsap.utils.selector(root)
        // Anything already on screen when this file arrives stays put: hiding it now would flash.
        const later = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92
        const reading = 'top 68%'

        const img = q<HTMLElement>('[data-anim="hero-img"] img')[0]
        if (img) {
          gsap.fromTo(
            img,
            { yPercent: -3, scale: 1.08 },
            { yPercent: 4, scale: 1.08, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top 10%', end: 'bottom top', scrub: true } },
          )
        }

        const risers = q<HTMLElement>('[data-anim="rise"]').filter(later)
        if (risers.length) {
          gsap.set(risers, { autoAlpha: 0, y: 32 })
          ScrollTrigger.batch(risers, {
            start: 'top 90%',
            once: true,
            onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.85, ease: 'power3.out', stagger: 0.1, overwrite: true, clearProps: SETTLED }),
          })
        }

        // The ingredient receipt feeds out top first, its rows a beat behind.
        const receipt = q<HTMLElement>('[data-anim="receipt"]')[0]
        if (receipt && later(receipt)) {
          gsap
            .timeline({ scrollTrigger: { trigger: receipt, start: 'top 88%', once: true } })
            .fromTo(receipt, { clipPath: 'inset(0 0 100% 0)', y: -28 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1.3, ease: 'power2.out', clearProps: 'clipPath' })
            .from(q('[data-anim="receipt-line"]'), { autoAlpha: 0, x: -10, duration: 0.5, ease: 'power2.out', stagger: 0.06 }, 0.25)
        }

        // Bars grow from zero, so their lengths read as amounts.
        for (const kind of ['macro', 'bar']) {
          const bars = q<HTMLElement>(`[data-anim="${kind}"]`)
          if (!bars.length || !later(bars[0])) continue
          gsap.from(bars, { scaleX: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09, scrollTrigger: { trigger: bars[0], start: 'top 90%', once: true } })
        }

        for (const el of q<HTMLElement>('[data-count]')) {
          if (!later(el)) continue
          const to = Number(el.dataset.count)
          const n = { v: 0 }
          el.textContent = num(0)
          gsap.to(n, {
            v: to,
            duration: 1.3,
            ease: 'power2.out',
            onUpdate: () => void (el.textContent = num(Math.round(n.v))),
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          })
        }

        // Steps: each number fills in as it reaches the reading line, and the line to the next
        // step draws itself while you read this one.
        for (const dot of q<HTMLElement>('[data-anim="step-dot"]')) {
          ScrollTrigger.create({ trigger: dot, start: reading, end: 'max', toggleClass: 'is-on' })
        }
        for (const fill of q<HTMLElement>('[data-anim="step-fill"]')) {
          gsap.fromTo(
            fill,
            { scaleY: 0 },
            { scaleY: 1, ease: 'none', scrollTrigger: { trigger: fill.parentElement, start: reading, end: 'bottom+=20 68%', scrub: 0.4 } },
          )
        }

        // Late content (the video, reviews, "all stores") changes the page height: re-measure.
        let timer = 0
        const ro = new ResizeObserver(() => {
          clearTimeout(timer)
          timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
        })
        if (root.current) ro.observe(root.current)
        return () => {
          clearTimeout(timer)
          ro.disconnect()
        }
      })
    },
    { scope: root },
  )
  return null
}
