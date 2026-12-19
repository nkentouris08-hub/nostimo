import { X } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

// Free-text chips: type, press Enter or comma. Used for allergies and "ingredients I have".
export function ChipInput({ value, onChange, placeholder, label, className }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; label: string; className?: string }) {
  const [text, setText] = useState('')
  const add = () => {
    const parts = text.split(',').map((x) => x.trim()).filter(Boolean)
    if (!parts.length) return
    onChange([...new Set([...value, ...parts])].slice(0, 25))
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add()
    } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
  }
  return (
    <div className={cn('flex min-h-11 flex-wrap items-center gap-1.5 rounded-2xl border bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring/40', className)}>
      {value.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-sm">
          {v}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`${v} ×`} className="text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        onBlur={add}
        placeholder={value.length ? '' : placeholder}
        aria-label={label}
        className="min-w-32 flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-muted-foreground/70"
      />
    </div>
  )
}
