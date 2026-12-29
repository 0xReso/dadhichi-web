import type { Drafts } from './drafts'
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import type { Entry, Source } from './types'
import type { parseRoute } from './data'
import { get } from './data'
import { targets } from './export'
import { isRetired } from './routes'

const never = () => () => {}
/** False for the render that adopts the prerendered Home, which cannot know this browser's settings. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false)

const reducedMotion = '(prefers-reduced-motion: reduce)'
function watchMotion(change: () => void) {
  const media = matchMedia(reducedMotion)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
export const useReduced = () => useSyncExternalStore(watchMotion, () => matchMedia(reducedMotion).matches, () => false)

export function useStored<T>(key: string, initial: T) {
  const id = 'dadhichi.' + key
  const [value, set] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(id)
      if (raw === null) return initial
      if (key === 'mode') return (raw === 'dark' || raw === 'porcelain-dark' ? 'dark' : 'light') as T
      const parsed = JSON.parse(raw)
      if (Array.isArray(initial) !== Array.isArray(parsed) || typeof parsed !== typeof initial)
        return initial
      return (parsed ?? initial) as T
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(id, key === 'mode' ? String(value) : JSON.stringify(value))
    } catch {
      window.dispatchEvent(new Event('storage-unavailable'))
    }
  }, [id, key, value])
  return [value, set] as const
}
export function useKeys(fn: (e: KeyboardEvent) => void, global = false) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && global) return fn(e)
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target
      if (
        e.key !== 'Escape' &&
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input,textarea,select'))
      )
        return
      fn(e)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [fn, global])
}
export interface Stack {
  ids: string[]
  custom: Record<string, string>
  target: string
}
export function sanitizeStack(input: Partial<Stack>): Stack {
  const ids: string[] = [],
    custom: Record<string, string> = {}
  for (const id of Array.isArray(input.ids) ? input.ids : []) {
    if (typeof id !== 'string' || ids.includes(id) || isRetired(id)) continue
    const p = get(id)
    if (p) {
      if (!ids.includes(p.id) && !isRetired(p.id)) ids.push(p.id)
    } else if (/^local-[\w-]+$/.test(id) && typeof input.custom?.[id] === 'string') {
      ids.push(id)
      custom[id] = input.custom[id]
    }
  }
  return { ids, custom, target: input.target && targets.includes(input.target) ? input.target : targets[0] }
}
export function stackEntries(s: Stack): Source[] {
  return s.ids.map(
    (id) =>
      get(id) ?? {
        id,
        title: 'Custom 3D Forge',
        author: 'Local Forge',
        source: 'Local snapshot',
        text: s.custom[id],
      },
  )
}
export type Modal =
  | { kind: 'palette' | 'help' | 'stack' }
  | { kind: 'peek'; p: Entry; block?: number }
  | { kind: 'import'; stack: Stack; dropped?: number }
export type Focus = {
  drafts?: Drafts
  p: Entry
  from?: HTMLElement
  block?: number
  mode?: 'Reader' | 'Customize'
}
interface Workspace {
  location: ReturnType<typeof parseRoute>
  modal: Modal | null
  show: (dialog: Modal | null) => void
  focus: Focus | null
  read: (focus: Focus | null) => void
  dark: boolean
  toggleDark: () => void
  saved: string[]
  save: (id: string) => void
  stack: Stack
  setStack: (s: Stack) => void
  add: (ids: string[], target?: string, open?: boolean) => void
  toast: (message: string) => void
}
export const Context = createContext<Workspace>(null!)
export const useDesk = () => useContext(Context)

export function useFocusAction(launch: () => void) {
  useEffect(() => {
    window.addEventListener('zen-open', launch)
    return () => window.removeEventListener('zen-open', launch)
  }, [launch])
}
