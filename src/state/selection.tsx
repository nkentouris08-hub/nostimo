import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

// "I'll cook this" selection. Lives in localStorage so guests keep it across reloads.
export interface SelectionItem {
  recipe_id: string
  title: string
  servings: number
  base_servings: number
  image_url: string | null
  // How many times this recipe is cooked (a diet plan can send the same recipe several times).
  times?: number
}

interface SelectionState {
  items: SelectionItem[]
  has: (id: string) => boolean
  toggle: (item: SelectionItem) => boolean
  add: (items: SelectionItem[]) => void
  setServings: (id: string, servings: number) => void
  remove: (id: string) => void
  clear: () => void
}

const KEY = 'nostimo.selection'
const Ctx = createContext<SelectionState | null>(null)

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SelectionItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]')
    } catch {
      return []
    }
  })
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items))
  }, [items])

  const value = useMemo<SelectionState>(
    () => ({
      items,
      has: (id) => items.some((i) => i.recipe_id === id),
      toggle: (item) => {
        const exists = items.some((i) => i.recipe_id === item.recipe_id)
        setItems(exists ? items.filter((i) => i.recipe_id !== item.recipe_id) : [...items, item])
        return !exists
      },
      add: (incoming) =>
        setItems((cur) => {
          const map = new Map(cur.map((i) => [i.recipe_id, i]))
          for (const it of incoming) {
            const prev = map.get(it.recipe_id)
            map.set(it.recipe_id, prev ? { ...prev, times: (prev.times ?? 1) + (it.times ?? 1) } : it)
          }
          return [...map.values()]
        }),
      setServings: (id, servings) =>
        setItems((cur) => cur.map((i) => (i.recipe_id === id ? { ...i, servings: Math.max(1, Math.min(40, servings)) } : i))),
      remove: (id) => setItems((cur) => cur.filter((i) => i.recipe_id !== id)),
      clear: () => setItems([]),
    }),
    [items],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSelection() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSelection outside SelectionProvider')
  return v
}
