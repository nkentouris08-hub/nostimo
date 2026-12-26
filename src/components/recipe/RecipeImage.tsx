import { UtensilsCrossed } from 'lucide-react'
import { useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

// Food picture with a skeleton while it loads (or while the AI is still drawing it) and a calm fallback.
// True when the browser already holds this picture, so it can show at once without the fade
// (it also lets a photo transition from a recipe card land on a picture, not a skeleton).
function inCache(src: string | null | undefined) {
  if (!src) return false
  const img = new Image()
  img.src = src
  return img.complete && img.naturalWidth > 0
}

export function RecipeImage({ src, alt, pending, className }: { src: string | null | undefined; alt: string; pending?: boolean; className?: string }) {
  const [loaded, setLoaded] = useState(() => inCache(src))
  const [broken, setBroken] = useState(false)
  if (!src || broken) {
    return pending ? (
      <Skeleton className={cn('rounded-none', className)} />
    ) : (
      <div className={cn('grid place-items-center bg-terracotta-soft text-primary/50', className)}>
        <UtensilsCrossed className="size-10" />
      </div>
    )
  }
  return (
    <div className={cn('relative overflow-hidden bg-muted', className)}>
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setBroken(true)}
        className={cn('size-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  )
}
