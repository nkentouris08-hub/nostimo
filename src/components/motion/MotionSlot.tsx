import { Component, Suspense, type ReactNode } from 'react'

// Holds a page's motion component (GSAP), which every page loads as its own lazy file:
//   const XMotion = lazy(() => import('...').catch(() => ({ default: () => null })))
// The .catch covers a file that fails to load (offline, stale cache); this boundary covers a
// runtime error inside the motion code. Either way the page drops the motion and stays usable.
export class MotionSlot extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : <Suspense fallback={null}>{this.props.children}</Suspense>
  }
}
