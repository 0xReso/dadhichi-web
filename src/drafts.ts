// Created by a Reader and shared only with its focus view. No browser storage.
type Draft = {
  brief: Record<string, string>
  values: Record<string, string>
  context: string
  review: string[]
}

export function createDrafts() {
  const entries = new Map<string, Partial<Draft>>()
  const listeners = new Set<() => void>()
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    get(key: string) {
      return entries.get(key)
    },
    update(key: string, changes: Partial<Draft>) {
      entries.set(key, { ...entries.get(key), ...changes })
      listeners.forEach(listener => listener())
    },
  }
}

export type Drafts = ReturnType<typeof createDrafts>
