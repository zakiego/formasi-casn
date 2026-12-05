import { useEffect, useSyncExternalStore } from "react"

function subscribe(fn: () => void) {
  window.addEventListener("hashchange", fn)
  return () => window.removeEventListener("hashchange", fn)
}

const getHash = () => location.hash || "#/"

export type Route = { segments: string[]; query: URLSearchParams; path: string }

export function parse(hash: string): Route {
  const raw = hash.replace(/^#/, "") || "/"
  const [pathPart, queryPart = ""] = raw.split("?")
  const segments = pathPart.split("/").filter(Boolean).map(decodeURIComponent)
  return { segments, query: new URLSearchParams(queryPart), path: "/" + segments.join("/") }
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash)
  return parse(hash)
}

export function href(path: string, query?: Record<string, string | number | null | undefined>) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v != null && v !== "") q.set(k, String(v))
  const qs = q.toString()
  return `#${path}${qs ? `?${qs}` : ""}`
}

export function go(path: string, query?: Record<string, string | number | null | undefined>) {
  location.hash = href(path, query)
}

/** Set or clear one query param on the current route without adding history. */
export function setParam(key: string, value: string | null) {
  const r = parse(getHash())
  if (value == null || value === "") r.query.delete(key)
  else r.query.set(key, value)
  const qs = r.query.toString()
  history.replaceState(null, "", `#${r.path}${qs ? `?${qs}` : ""}`)
  window.dispatchEvent(new HashChangeEvent("hashchange"))
}

export function useScrollTopOnPath(path: string) {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [path])
}
