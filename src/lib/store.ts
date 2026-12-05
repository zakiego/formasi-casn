import { useSyncExternalStore } from "react"

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or blocked storage: keep the value in memory only.
  }
}

function createStore<T>(key: string, fallback: T, normalize: (v: T) => T = (v) => v) {
  let value = normalize(read(key, fallback))
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set(next: T) {
      value = next
      write(key, next)
      subs.forEach((s) => s())
    },
    subscribe(fn: () => void) {
      subs.add(fn)
      return () => subs.delete(fn)
    },
  }
}

const majorStore = createStore<number | null>("casn:major", null)
const savedStore = createStore<string[]>("casn:saved", [])

export function useMajor() {
  const major = useSyncExternalStore(majorStore.subscribe, majorStore.get)
  return [major, majorStore.set] as const
}

export function useSaved() {
  const saved = useSyncExternalStore(savedStore.subscribe, savedStore.get)
  const toggle = (id: string) => savedStore.set(saved.includes(id) ? saved.filter((s) => s !== id) : [id, ...saved])
  const add = (id: string) => !saved.includes(id) && savedStore.set([id, ...saved])
  const remove = (id: string) => savedStore.set(saved.filter((s) => s !== id))
  return { saved, toggle, add, remove, has: (id: string) => saved.includes(id) }
}

const onlyMineStore = createStore<boolean>("casn:onlyMine", true)

export function useOnlyMine() {
  const on = useSyncExternalStore(onlyMineStore.subscribe, onlyMineStore.get)
  return [on, onlyMineStore.set] as const
}

/** The onboarding answers besides the major, which lives in Jurusanku. */
/** `provinces` narrows the chosen islands to some of their provinces (ids). Empty means the whole island. */
export type Profile = { age: string; islands: string[]; provinces: string[]; special: string[] }

const emptyProfile: Profile = { age: "", islands: [], provinces: [], special: [] }

// Profiles saved before provinces existed lack the key.
const profileStore = createStore<Profile>("casn:profile", emptyProfile, (v) => ({ ...emptyProfile, ...v }))

export function useProfile() {
  const profile = useSyncExternalStore(profileStore.subscribe, profileStore.get)
  return [profile, profileStore.set] as const
}
