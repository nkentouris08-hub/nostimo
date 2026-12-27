import { useRef } from 'react'

// Radix gives focus back to a dialog's Trigger when it closes. Panels opened from code have no
// Trigger, so focus would drop to <body> and a keyboard user would land at the top of the page.
// Remember what had focus when the panel opened and go back to it.
export function useReturnFocus(onOpenAutoFocus?: (e: Event) => void, onCloseAutoFocus?: (e: Event) => void) {
  const opener = useRef<HTMLElement | null>(null)
  return {
    onOpenAutoFocus: (e: Event) => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      onOpenAutoFocus?.(e)
    },
    onCloseAutoFocus: (e: Event) => {
      onCloseAutoFocus?.(e)
      const el = opener.current
      opener.current = null
      if (e.defaultPrevented || !el || !el.isConnected || el === document.body) return
      e.preventDefault()
      el.focus({ preventScroll: true })
    },
  }
}
