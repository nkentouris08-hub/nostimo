import { APP_NAME } from '@/config'

// Wordmark: a small terracotta bowl and the name. Name always comes from APP_NAME.
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="var(--primary)" />
        <path d="M7 15h18a9 9 0 0 1-18 0Z" fill="var(--primary-foreground)" />
        <path d="M13 11c0-2 2-2 2-4M18 11c0-2 2-2 2-4" stroke="var(--primary-foreground)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
      <span className="font-heading text-lg font-semibold tracking-tight">{APP_NAME}</span>
    </span>
  )
}
