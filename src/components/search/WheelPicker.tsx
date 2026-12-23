import { useCallback, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const ROW = 40 // px per row
const VISIBLE = 5 // rows on screen, the middle one is the value

// A drum picker like the iPhone timer: scroll, swipe or drag the numbers, the one in the band is chosen.
// Rows tilt and fade towards the edges. Arrow keys work too.
export function WheelPicker({
  values,
  value,
  onChange,
  unit,
  label,
  className,
}: {
  values: number[]
  value: number
  onChange: (v: number) => void
  unit?: string
  label: string
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const drag = useRef<{ y: number; top: number } | null>(null)
  const index = Math.max(0, values.indexOf(value))

  // Tilt and fade each row by its distance from the middle (direct style writes: smooth at 60 fps).
  const paint = useCallback(() => {
    const el = box.current
    if (!el) return
    const centre = el.scrollTop + (ROW * VISIBLE) / 2
    for (const row of Array.from(el.children) as HTMLElement[]) {
      const d = (row.offsetTop + ROW / 2 - centre) / ROW
      const a = Math.min(Math.abs(d), 2.6)
      row.style.transform = `rotateX(${(-d * 18).toFixed(1)}deg) scale(${(1 - a * 0.06).toFixed(3)})`
      row.style.opacity = String(Math.max(0.15, 1 - a * 0.34))
    }
  }, [])

  const scrollToIndex = useCallback((i: number, smooth = true) => {
    box.current?.scrollTo({ top: i * ROW, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  // Start on the current value.
  useEffect(() => {
    scrollToIndex(index, false)
    paint()
    // only on mount: later value changes come from the wheel itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onScroll = () => {
    paint()
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const el = box.current
      if (!el || drag.current) return
      const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)))
      if (values[i] !== value) onChange(values[i])
      if (Math.abs(el.scrollTop - i * ROW) > 1) scrollToIndex(i)
    }, 90)
  }

  // Mouse drag on desktop (touch already scrolls natively).
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !box.current) return
    drag.current = { y: e.clientY, top: box.current.scrollTop }
    box.current.style.scrollSnapType = 'none'
    box.current.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !box.current) return
    box.current.scrollTop = drag.current.top - (e.clientY - drag.current.y)
  }
  const onPointerUp = () => {
    if (!drag.current || !box.current) return
    drag.current = null
    box.current.style.scrollSnapType = ''
    onScroll()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = Math.min(values.length - 1, Math.max(0, index + step))
    onChange(values[i])
    scrollToIndex(i)
  }

  return (
    <div className={cn('relative select-none', className)} style={{ height: ROW * VISIBLE }}>
      {/* the band the chosen value sits in */}
      <div className="pointer-events-none absolute inset-x-0 rounded-xl bg-muted" style={{ top: ROW * 2, height: ROW }} />
      {unit && (
        <span className="pointer-events-none absolute right-3 z-10 flex items-center text-sm font-medium text-muted-foreground" style={{ top: ROW * 2, height: ROW }}>
          {unit}
        </span>
      )}
      <div
        ref={box}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={values[0]}
        aria-valuemax={values[values.length - 1]}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-xl outline-none [perspective:420px] [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-scrollbar]:hidden"
        style={{
          paddingBlock: ROW * 2,
          maskImage: 'linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)',
          cursor: 'grab',
        }}
      >
        {values.map((v, i) => (
          <div
            key={v}
            onClick={() => {
              onChange(v)
              scrollToIndex(i)
            }}
            className={cn('flex snap-center items-center justify-center text-xl tabular-nums transition-colors', v === value ? 'font-semibold text-foreground' : 'text-muted-foreground')}
            style={{ height: ROW, transformOrigin: 'center', willChange: 'transform' }}
          >
            {v}
          </div>
        ))}
      </div>
    </div>
  )
}
