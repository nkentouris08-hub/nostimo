import { useEffect, useRef, useState } from 'react'
import { eur } from '@/lib/format'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A number that glides to its new value instead of jumping, e.g. prices when the servings
// change. The first render shows the value as is. Reduced motion always shows the value as is.
export function AnimatedNumber({ value, format = eur, duration = 450 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const a = from.current
    if (a === value || still()) {
      from.current = value
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const v = a + (value - a) * (1 - (1 - p) ** 3)
      from.current = v
      setShown(v)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  // Right after a change, before the first frame runs, `shown` still holds the old value.
  return <>{format(still() ? value : shown)}</>
}
