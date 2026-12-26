import { createElement, lazy, useState, type ComponentType } from 'react'

// A lazy page that can also be loaded ahead of time. Once preloaded it renders straight away,
// without the one Suspense pass React.lazy always takes. The photo transition from a recipe card
// needs that: the new page has to be on screen in the same render as the navigation.
export function preloadable<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let ready: ComponentType<P> | undefined
  const remember = (m: { default: ComponentType<P> }) => ((ready ??= m.default), m)
  const Lazy = lazy(() => load().then(remember))
  function Page(props: P) {
    // Each mount keeps the component it started with, so it never switches mid-life.
    const [C] = useState<ComponentType<P>>(() => ready ?? Lazy)
    return createElement(C, props)
  }
  const preload = () => void load().then(remember).catch(() => {})
  return [Page, preload] as const
}
