import { useEffect, useMemo } from "react"

import {
  agencyFromSlug,
  agencyShort,
  jurusanScope,
  levelFromSlug,
  levelLabel,
  levelPath,
  majorFromParam,
  majorLabel,
  majorPath,
  majorsFromSlug,
  matchesScope,
  placeLabel,
  provinceFromSlug,
  provinceName,
  provincePath,
  regencyFromSlug,
  regencyPath,
  scopeWords,
  titleCase,
  type Dataset,
  type Formasi,
} from "./formasi"
import {
  agencyListMeta,
  agencyMeta,
  bareTitle,
  educationMeta,
  formasiTitle,
  gajiMeta,
  homeMeta,
  jurusanMeta,
  levelMeta,
  majorMeta,
  mapMeta,
  onboardingMeta,
  recommendationMeta,
  ORIGIN,
  provinceMeta,
  regencyMeta,
  savedMeta,
  searchMeta,
  shareImageUrl,
  swipeMeta,
  type PageMeta,
  type Totals,
} from "./meta"
import type { Route } from "./router"

function totals(rows: Formasi[]): Totals {
  const agencies = new Set<string>()
  let seats = 0
  for (const r of rows) {
    seats += r.seats
    agencies.add(r.agency)
  }
  return { seats, formasi: rows.length, agencies: agencies.size }
}

export function metaFor(data: Dataset, route: Route, major: number | null): PageMeta {
  const [first, a, b] = route.segments
  switch (first) {
    case "peta": {
      const prov = a ? provinceFromSlug(data, a) : null
      if (prov == null) return mapMeta(totals(data.rows), 38)
      const provRows = data.rows.filter((r) => r.province === prov)
      const reg = b ? regencyFromSlug(data, prov, b) : null
      if (b && reg != null) {
        const regRows = provRows.filter((r) => r.regency === reg)
        const name = reg || "Tingkat provinsi"
        return regencyMeta(name, provinceName(data, prov), regencyPath(data, prov, reg), totals(reg ? regRows : provRows.filter((r) => !r.regency)))
      }
      const regencies = new Set(provRows.map((r) => r.regency).filter(Boolean)).size
      return { ...provinceMeta(provinceName(data, prov), provincePath(data, prov).split("/").pop()!, totals(provRows), regencies) }
    }
    case "instansi": {
      const agency = a ? agencyFromSlug(data, a) : null
      if (!agency) return agencyListMeta(totals(data.rows))
      const rows = data.rows.filter((r) => r.agency === agency)
      return agencyMeta(agency, a, totals(rows), new Set(rows.map((r) => r.title)).size)
    }
    case "jurusan": {
      const shown = majorFromParam(data, route.query.get("jurusan"), major) ?? major
      if (shown == null) return jurusanMeta()
      const scope = jurusanScope(route.query, data)
      return jurusanMeta(majorLabel(data.majors[shown]), totals(data.rows.filter((r) => r.majors.includes(shown) && matchesScope(r, scope))), scopeWords(scope, data))
    }
    case "pendidikan": {
      const level = a ? levelFromSlug(data, a) : null
      if (level == null) return educationMeta(totals(data.rows))
      const majors = b ? majorsFromSlug(data, level, b) : []
      if (majors.length) {
        const rows = data.rows.filter((r) => r.majors.some((m) => majors.includes(m)))
        return majorMeta(majorLabel(data.majors[majors[0]]), majorPath(data, majors[0]), totals(rows))
      }
      const rows = data.rows.filter((r) => r.majors.some((m) => data.majorLevels[m] === level))
      return levelMeta(levelLabel(level), levelPath(level), totals(rows))
    }
    case "cari": {
      const q = route.query.get("q")?.trim()
      return searchMeta(q || undefined)
    }
    case "gaji":
      return gajiMeta()
    case "geser":
      return swipeMeta()
    case "incaran":
      return savedMeta()
    case "mulai":
      return a === "hasil" ? recommendationMeta() : onboardingMeta()
    default:
      return homeMeta(totals(data.rows))
  }
}

function setMeta(selector: string, attr: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector)
  if (!el) {
    const [, tag, key, name] = selector.match(/^(\w+)\[(\w+)="([^"]+)"\]$/) ?? []
    if (!tag) return
    el = document.createElement(tag) as HTMLMetaElement
    el.setAttribute(key, name)
    document.head.append(el)
  }
  el.setAttribute(attr, value)
}

/** Keeps <title>, description, canonical and share tags in step with the route. */
export function usePageMeta(data: Dataset | null, route: Route, major: number | null, detail: Formasi | null) {
  const meta = useMemo(() => (data ? metaFor(data, route, major) : null), [data, route.path, route.query.toString(), major])

  useEffect(() => {
    if (!meta || !data) return
    const title = detail ? formasiTitle(titleCase(detail.title), agencyShort(detail.agency), placeLabel(data, detail)) : meta.title
    document.title = title
    setMeta('meta[name="description"]', "content", meta.description)
    setMeta('link[rel="canonical"]', "href", ORIGIN + meta.path)
    setMeta('meta[property="og:title"]', "content", title)
    setMeta('meta[property="og:description"]', "content", meta.description)
    setMeta('meta[property="og:url"]', "content", ORIGIN + meta.path)
    setMeta('meta[name="twitter:title"]', "content", title)
    setMeta('meta[name="twitter:description"]', "content", meta.description)
    const image = shareImageUrl(meta.path, route.query)
    setMeta('meta[property="og:image"]', "content", image)
    setMeta('meta[property="og:image:alt"]', "content", bareTitle(meta.title))
    setMeta('meta[name="twitter:image"]', "content", image)
    setMeta('meta[name="robots"]', "content", meta.noindex ? "noindex" : "index, follow")
  }, [meta, detail, data, route.query])
}
