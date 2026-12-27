import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import type { RefObject } from 'react'
import { eur } from '@/lib/format'
import { SETTLED } from '@/lib/motion'

gsap.registerPlugin(useGSAP, ScrollTrigger)

// Scroll motion for the landing page. Landing.tsx loads this file lazily, so GSAP and Lenis
// never weigh on the other pages. The hero intro is plain CSS (index.css) because it has to
// start with the first paint, before this file arrives.
//
// Targets are marked in Landing.tsx with data-anim:
//   rise        fades and rises in when it scrolls into view
//   step        a "how it works" step; step-line is the rule drawn across its top
//   deal        a tier card: dealt out of a stack while you scroll (side by side layout only)
//   parallax    a photo that drifts slower than its frame
//   cta         the closing red panel, grows into place
//   float       a decorative circle in that panel
//   hero        the hero section; hero-photo and hero-receipt follow the pointer
// data-count="12.76" counts a price up from zero when it comes into view.
export default function LandingMotion({ root }: { root: RefObject<HTMLElement | null> }) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(
        { motion: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 768px)', pointer: '(pointer: fine)' },
        (ctx) => {
          const { motion, wide, pointer } = ctx.conditions as { motion: boolean; wide: boolean; pointer: boolean }
          if (!motion) return // reduced motion: the page stays exactly as rendered

          const q = gsap.utils.selector(root)
          // Anything already on screen when this file arrives stays put: hiding it now would flash.
          const later = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92

          // Smooth wheel scrolling. Popovers, dialogs and drawers keep their own native scroll.
          const lenis = new Lenis({
            autoRaf: true,
            anchors: true,
            stopInertiaOnNavigate: true,
            prevent: (node) => !!node.closest?.('[data-radix-popper-content-wrapper], [role="dialog"], [data-vaul-drawer]'),
          })
          lenis.on('scroll', ScrollTrigger.update)
          // A dialog, sheet or select locks the page (Radix marks <body> with data-scroll-locked).
          // Lenis scrolls by itself, so it has to pause too, or the wheel moves the page behind the popup.
          const locked = new MutationObserver(() => (document.body.hasAttribute('data-scroll-locked') ? lenis.stop() : lenis.start()))
          locked.observe(document.body, { attributes: true, attributeFilter: ['data-scroll-locked'] })

          // How it works: the steps rise one after another and draw their top rule.
          const steps = q<HTMLElement>('[data-anim="step"]')
          if (steps.length && later(steps[0])) {
            const lines = q('[data-anim="step-line"]')
            gsap.set(steps, { autoAlpha: 0, y: 36 })
            gsap.set(lines, { scaleX: 0 })
            gsap
              .timeline({ scrollTrigger: { trigger: steps[0], start: 'top 85%', once: true } })
              .to(steps, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.16, clearProps: SETTLED })
              .to(lines, { scaleX: 1, duration: 1, ease: 'power2.inOut', stagger: 0.16 }, 0.15)
          }

          // Tiers: on a wide screen the three cards start as one stack and deal out as you scroll.
          // offsetLeft ignores transforms, so the stack position stays right after a refresh.
          const deck = q<HTMLElement>('[data-anim="deal"]')
          if (wide && deck.length === 3 && later(deck[0])) {
            const mid = deck[1]
            gsap.from(deck, {
              x: (_i: number, el: HTMLElement) => mid.offsetLeft + mid.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2),
              y: 90,
              rotation: (i: number) => [-10, 4, 11][i],
              ease: 'none',
              scrollTrigger: { trigger: deck[0].parentElement, start: 'top 88%', end: 'top 30%', scrub: 0.8, invalidateOnRefresh: true },
            })
          }

          // Everything marked rise (and, on phones, the tier cards) fades up as it arrives.
          const risers = [...q<HTMLElement>('[data-anim="rise"]'), ...(wide ? [] : deck)].filter(later)
          if (risers.length) {
            gsap.set(risers, { autoAlpha: 0, y: 44 })
            ScrollTrigger.batch(risers, {
              start: 'top 88%',
              once: true,
              onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.95, ease: 'power3.out', stagger: 0.12, overwrite: true, clearProps: SETTLED }),
            })
          }

          // Prices count up from zero the first time they come into view. They stay hidden until
          // then, so a card never shows "0,00 €" while it is still being dealt.
          for (const el of q<HTMLElement>('[data-count]')) {
            if (!later(el)) continue
            const to = Number(el.dataset.count)
            const n = { v: 0 }
            el.textContent = eur(0)
            gsap.set(el, { autoAlpha: 0 })
            gsap
              .timeline({ scrollTrigger: { trigger: el, start: 'top 80%', once: true } })
              .to(el, { autoAlpha: 1, duration: 0.3 })
              .to(n, { v: to, duration: 1.4, ease: 'power2.out', onUpdate: () => void (el.textContent = eur(n.v)) }, 0)
          }

          // Feature photos drift a little slower than their cards.
          for (const img of q<HTMLElement>('[data-anim="parallax"]')) {
            gsap.fromTo(
              img,
              { yPercent: -7, scale: 1.16 },
              { yPercent: 7, scale: 1.16, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
            )
          }

          // Closing panel grows into place; its circles drift slowly.
          const cta = q<HTMLElement>('[data-anim="cta"]')[0]
          if (cta) {
            gsap.fromTo(cta, { scale: 0.9 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: cta, start: 'top bottom', end: 'top 50%', scrub: 0.6 } })
            q('[data-anim="float"]').forEach((c, i) =>
              gsap.to(c, { x: i ? 18 : -14, y: i ? -20 : 24, duration: 5 + i * 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
            )
          }

          // Hero depth: with a mouse, the photo and the receipt lean away from the pointer by
          // different amounts, so they read as two layers.
          const hero = q<HTMLElement>('[data-anim="hero"]')[0]
          let onMove: ((e: PointerEvent) => void) | undefined
          let onLeave: (() => void) | undefined
          if (pointer && hero) {
            const photo = q('[data-anim="hero-photo"]')[0]
            const receipt = q('[data-anim="hero-receipt"]')[0]
            const to = (el: Element | undefined, prop: 'x' | 'y') => (el ? gsap.quickTo(el, prop, { duration: 0.9, ease: 'power3' }) : () => {})
            const [px, py, rx, ry] = [to(photo, 'x'), to(photo, 'y'), to(receipt, 'x'), to(receipt, 'y')]
            onMove = (e) => {
              const nx = e.clientX / window.innerWidth - 0.5
              const ny = e.clientY / window.innerHeight - 0.5
              px(nx * -16)
              py(ny * -12)
              rx(nx * 26)
              ry(ny * 18)
            }
            onLeave = () => [px, py, rx, ry].forEach((go) => go(0)) // drift back to centre
            hero.addEventListener('pointermove', onMove)
            hero.addEventListener('pointerleave', onLeave)
          }

          return () => {
            if (hero && onMove) hero.removeEventListener('pointermove', onMove)
            if (hero && onLeave) hero.removeEventListener('pointerleave', onLeave)
            locked.disconnect()
            lenis.destroy()
          }
        },
      )
    },
    { scope: root },
  )
  return null
}
