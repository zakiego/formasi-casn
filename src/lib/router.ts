import { useEffect, useSyncExternalStore } from "react"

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

/** How many in-app pages sit behind this history entry. */
const depth = (): number => (history.state as { depth?: number } | null)?.depth ?? 0
const push = (url: string) => history.pushState({ depth: depth() + 1 }, "", url)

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
  const q = new URLSearchParams(location.search)
  if (value == null || value === "") q.delete(key)
  else q.set(key, value)
  const qs = q.toString()
  history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}`)
  notify()
}

/** Old links used hash routes (#/peta/63); move them to the path once on load. */
export function upgradeHashRoute() {
  if (location.hash.startsWith("#/")) {
    const legacy = location.hash.slice(1)
    const [path, hashQuery = ""] = legacy.split("?")
    const q = new URLSearchParams(location.search)
    for (const [k, v] of new URLSearchParams(hashQuery)) q.set(k, v)
    const qs = q.toString()
    history.replaceState(null, "", `${path}${qs ? `?${qs}` : ""}`)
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

export function useScrollTopOnPath(path: string) {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])
}
