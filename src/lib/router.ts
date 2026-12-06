import { useEffect, useLayoutEffect, useSyncExternalStore } from "react"

const EVENT = "locationchange"

function subscribe(fn: () => void) {
  window.addEventListener("popstate", fn)
  window.addEventListener(EVENT, fn)
  return () => {
    window.removeEventListener("popstate", fn)
    window.removeEventListener(EVENT, fn)
  }
}

const getLocation = () => location.pathname + location.search

export type Route = { segments: string[]; query: URLSearchParams; path: string }

export function parse(url: string): Route {
  const [pathPart, queryPart = ""] = url.split("?")
  const segments = pathPart.split("/").filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s)
    } catch {
      return s
    }
  })
  return { segments, query: new URLSearchParams(queryPart), path: "/" + segments.join("/") }
}

export function useRoute(): Route {
  return parse(useSyncExternalStore(subscribe, getLocation))
}

const notify = () => window.dispatchEvent(new Event(EVENT))

/**
 * What the app keeps on each history entry: a key for it, how many in-app pages sit
 * behind it, how far it was scrolled when the person left it, and which panel param it opened.
 */
type EntryState = { key?: string; depth?: number; scroll?: number; panel?: string }

const entry = (): EntryState => (history.state as EntryState | null) ?? {}
const depth = (): number => entry().depth ?? 0
const newKey = () => Math.random().toString(36).slice(2, 10)

// The app puts the scroll back itself once the page it returns to has rendered.
// The browser's own restore runs before that and lands short on long pages.
if (typeof history !== "undefined" && "scrollRestoration" in history) history.scrollRestoration = "manual"

/** Where each entry was left, by key. Back and Forward both read it; `scroll` on the entry covers a reload. */
const positions = new Map<string, number>()
/** The key of the entry on screen. */
let shown = ""
/** Set by Back and Forward, cleared by in-app navigation, so a page change knows whether to restore the scroll. */
let popped = false

if (typeof window !== "undefined") {
  if (!entry().key) history.replaceState({ ...entry(), key: newKey() }, "")
  shown = entry().key ?? ""
  window.addEventListener("popstate", () => {
    // The page on screen is still the one being left, so its scroll is still current.
    positions.set(shown, window.scrollY)
    shown = entry().key ?? ""
    popped = true
  })
}

function push(url: string, state: EntryState = {}) {
  positions.set(shown, window.scrollY)
  history.replaceState({ ...entry(), scroll: window.scrollY }, "")
  shown = newKey()
  history.pushState({ key: shown, depth: depth() + 1, ...state }, "", url)
  popped = false
}

export function href(path: string, query?: Record<string, string | number | null | undefined>) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v != null && v !== "") q.set(k, String(v))
  const qs = q.toString()
  return `${path}${qs ? `?${qs}` : ""}`
}

export function go(path: string, query?: Record<string, string | number | null | undefined>) {
  push(href(path, query))
  notify()
}

/** Set or clear one query param on the current route without adding history. */
export function setParam(key: string, value: string | null) {
  setParams({ [key]: value })
}

/** Several params in one history entry, so the page renders once with all of them. */
export function setParams(values: Record<string, string | null>) {
  const q = new URLSearchParams(location.search)
  for (const [key, value] of Object.entries(values)) {
    if (value == null || value === "") q.delete(key)
    else q.set(key, value)
  }
  const qs = q.toString()
  history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}`)
  notify()
}

/**
 * Open a panel kept in one query param (?f=, ?t=). The first open adds a history entry,
 * so the phone's Back gesture closes the panel instead of leaving the page.
 * Changing an open panel replaces the entry.
 */
export function openParam(key: string, value: string) {
  const q = new URLSearchParams(location.search)
  if (q.has(key)) return setParam(key, value)
  q.set(key, value)
  push(`${location.pathname}?${q}`, { panel: key })
  notify()
}

/** Close a panel opened with `openParam`: step back over its entry, or drop the param when the page was opened with it. */
export function closeParam(key: string) {
  if (entry().panel === key && new URLSearchParams(location.search).has(key)) history.back()
  else setParam(key, null)
}

/** Old links used hash routes (#/peta/63); move them to the path once on load. */
export function upgradeHashRoute() {
  if (location.hash.startsWith("#/")) {
    const legacy = location.hash.slice(1)
    const [path, hashQuery = ""] = legacy.split("?")
    const q = new URLSearchParams(location.search)
    for (const [k, v] of new URLSearchParams(hashQuery)) q.set(k, v)
    const qs = q.toString()
    history.replaceState(history.state, "", `${path}${qs ? `?${qs}` : ""}`)
  }
}

/** Same-origin link clicks navigate in place instead of reloading the page. */
export function useLinkInterception() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a")
      if (!a || a.target || a.hasAttribute("download")) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || /\.(json|png|webp|svg|xml|txt)$/.test(url.pathname)) return
      e.preventDefault()
      if (url.pathname + url.search !== getLocation()) {
        push(url.pathname + url.search)
        notify()
      }
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])
}

/** Go to the previous page, or to `fallback` when the page was opened directly. */
export function back(fallback: string) {
  if (depth() > 0) history.back()
  else go(fallback)
}

/** A new page starts at the top. Back and Forward return to where that page was left. */
export function useScrollTopOnPath(path: string) {
  useLayoutEffect(() => {
    const top = popped ? (positions.get(entry().key ?? "") ?? entry().scroll ?? 0) : 0
    popped = false
    window.scrollTo({ top })
  }, [path])
}
