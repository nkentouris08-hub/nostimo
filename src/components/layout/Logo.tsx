import type { CSSProperties } from 'react'
import { APP_NAME } from '@/config'

// The mark: a tomato that is also the accented ó of "nóstimo" (the stem is the accent).
// Drawn on the heading font's grid: one unit = 0.01em at weight 800, baseline at y = 82,
// the body overshoots it by 1.5 like a round letter does, the stem reaches the accent height.
// Keep in step with public/favicon.svg and scripts/make-icons.mjs.
export const TOMATO = {
  body: 'M30 32.6C46.4 32.6 59 42.6 59 57.2C59 72 46.4 83.5 30 83.5C13.6 83.5 1 72 1 57.2C1 42.6 13.6 32.6 30 32.6Z',
  calyx:
    'M30 29C24.8 31 17.8 33.2 9.4 40.4C16 38.8 19.6 38.3 22.6 37.9C21.4 41 19.8 44.4 18.6 48C23.8 44.2 27.2 41.2 30 39.6C32.8 41.2 36.2 44.2 41.4 48C40.2 44.4 38.6 41 37.4 37.9C40.4 38.3 44 38.8 50.6 40.4C42.2 33.2 35.2 31 30 29Z',
  stem: 'M30 33Q31.6 20 41.4 9.4',
}

export function TomatoMark({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 60 83.5" className={className} style={style} aria-hidden="true">
      <path d={TOMATO.body} fill="var(--primary)" />
      <path d={TOMATO.calyx} fill="var(--leaf)" />
      <path d={TOMATO.stem} stroke="var(--leaf)" strokeWidth="9" strokeLinecap="round" fill="none" />
    </svg>
  )
}

// Wordmark: "n", the tomato as "ó", "stimo". Size it with a text-* class; the mark scales with the font.
export function Logo({ className = 'text-2xl' }: { className?: string }) {
  return (
    <span className={`font-heading font-extrabold leading-none tracking-[-0.025em] whitespace-nowrap ${className}`}>
      <span aria-hidden="true">
        n
        <TomatoMark className="inline" style={{ height: '0.835em', width: '0.6em', verticalAlign: '-0.015em', marginRight: '-0.025em' }} />
        stimo
      </span>
      <span className="sr-only">{APP_NAME}</span>
    </span>
  )
}
