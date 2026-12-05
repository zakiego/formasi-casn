import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { GraduationCapIcon, MapPinIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react"

import { openFormasi, useIsDesktop } from "@/components/formasi-detail"
import { FormasiList, Hl, PageTitle } from "@/components/shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { setParam } from "@/lib/router"
import { formatNumber, normalize, provinceName, type Dataset, type Formasi } from "@/lib/formasi"
import { MineSwitch, sum, useScopedRows } from "./common"

const EXAMPLES = ["dokter gigi papua", "s1 akuntansi jawa barat", "pranata komputer", "perawat makassar", "dosen yogyakarta"]

const ALIASES: Record<string, string> = {
  jakarta: "31", jogja: "34", yogyakarta: "34", jabar: "32", jateng: "33", jatim: "35", sumut: "12", sumbar: "13",
  sumsel: "16", kalbar: "61", kalteng: "62", kalsel: "63", kaltim: "64", kaltara: "65", sulut: "71", sulteng: "72",
  sulsel: "73", sultra: "74", sulbar: "76", ntb: "52", ntt: "53", kepri: "21", babel: "19", malut: "82",
}

const LEVELS: [RegExp, string][] = [
  [/\b(s-?1|sarjana)\b/, "S-1"],
  [/\b(s-?2|magister)\b/, "S-2"],
  [/\b(s-?3|doktor)\b/, "S-3"],
  [/\b(d-?3|d-?iii)\b/, "D-III"],
  [/\b(d-?4|d-?iv)\b/, "D-IV"],
  [/\b(sma|smk|slta)\b/, "SLTA"],
]

type Place = { kind: "province" | "regency"; value: string; label: string }

function useIndex(data: Dataset) {
  return useMemo(() => {
    const places: [string, Place][] = []
    for (const [id, name] of Object.entries(data.provinces)) {
      if (id.startsWith("R-") || id === "X") continue
      places.push([normalize(name), { kind: "province", value: id, label: name }])
    }
    for (const [alias, id] of Object.entries(ALIASES)) places.push([alias, { kind: "province", value: id, label: provinceName(data, id) }])
    for (const reg of new Set(data.rows.map((r) => r.regency).filter(Boolean))) {
      const bare = normalize(reg.replace(/^(Kab\.|Kota) /, ""))
      if (bare.length >= 4) places.push([bare, { kind: "regency", value: reg, label: reg }])
    }
    places.sort((a, b) => b[0].length - a[0].length)
    const hay = new Map<number, string>()
    for (const r of data.rows)
      hay.set(r.key, normalize(`${r.title} ${r.agency} ${r.location} ${r.regency} ${provinceName(data, r.province)} ${r.majors.map((m) => data.majors[m]).join(" ")}`))
    return { places, hay }
  }, [data])
}

function parse(q: string, places: [string, Place][], dropPlace: boolean, dropLevel: boolean) {
  let rest = ` ${normalize(q)} `
  let place: Place | null = null
  if (!dropPlace)
    for (const [key, p] of places) {
      const i = rest.indexOf(` ${key} `)
      if (i !== -1) {
        place = p
        rest = rest.slice(0, i) + " " + rest.slice(i + key.length + 2)
        break
      }
    }
  let level: string | null = null
  if (!dropLevel)
    for (const [rx, lv] of LEVELS)
      if (rx.test(rest)) {
        level = lv
        rest = rest.replace(rx, " ")
        break
      }
  return { place, level, words: rest.split(/\s+/).filter((w) => w.length > 1) }
}

export function SearchFeature({ data, initial }: { data: Dataset; initial: string }) {
  const scoped = useScopedRows(data)
  const desktop = useIsDesktop()
  const [q, setQ] = useState(initial)
  const [dropPlace, setDropPlace] = useState(false)
  const [dropLevel, setDropLevel] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const idx = useIndex(data)
  const dq = useDeferredValue(q)

  useEffect(() => setQ(initial), [initial])

  const parsed = useMemo(() => parse(dq, idx.places, dropPlace, dropLevel), [dq, idx, dropPlace, dropLevel])
  const levelMajors = useMemo(() => {
    if (!parsed.level) return null
    const s = new Set<number>()
    data.majorLevels.forEach((lv, i) => lv === parsed.level && s.add(i))
    return s
  }, [data, parsed.level])

  const results = useMemo(() => {
    const { place, words } = parsed
    if (!place && !levelMajors && words.length === 0) return null
    const scored: [Formasi, number][] = []
    for (const r of scoped) {
      if (place && (place.kind === "province" ? r.province !== place.value : r.regency !== place.value)) continue
      if (levelMajors && !r.majors.some((m) => levelMajors.has(m))) continue
      const h = idx.hay.get(r.key)!
      if (!words.every((w) => h.includes(w))) continue
      const t = normalize(r.title)
      scored.push([r, words.filter((w) => t.includes(w)).length * 1e6 + r.seats])
    }
    return scored.sort((a, b) => b[1] - a[1]).map(([r]) => r)
  }, [scoped, parsed, levelMajors, idx])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement !== input.current) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const highlight = (text: string): ReactNode => {
    const words = parsed.words.filter((w) => w.length > 2)
    if (!words.length) return text
    const n = normalize(text)
    const marks: [number, number][] = []
    for (const w of words) for (let i = n.indexOf(w); i !== -1; i = n.indexOf(w, i + w.length)) marks.push([i, i + w.length])
    if (!marks.length) return text
    marks.sort((a, b) => a[0] - b[0])
    const out: ReactNode[] = []
    let at = 0
    for (const [s, e] of marks) {
      if (s < at) continue
      out.push(text.slice(at, s), <Hl key={s}>{text.slice(s, e)}</Hl>)
      at = e
    }
    out.push(text.slice(at))
    return out
  }

  const change = (v: string) => {
    setQ(v)
    setParam("q", v || null)
    setDropPlace(false)
    setDropLevel(false)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 md:py-12">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <PageTitle>Cari formasi</PageTitle>
          <MineSwitch data={data} />
        </div>
        <InputGroup className="h-12 bg-card">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput ref={input} autoFocus={desktop} className="text-base" placeholder="Jabatan, jurusan, atau kota…" value={q} onChange={(e) => change(e.target.value)} aria-label="Cari formasi" />
          <InputGroupAddon align="inline-end">
            {q ? (
              <InputGroupButton size="icon-xs" aria-label="Hapus pencarian" onClick={() => change("")}>
                <XIcon />
              </InputGroupButton>
            ) : (
              <Kbd className="hidden md:inline-flex">/</Kbd>
            )}
          </InputGroupAddon>
        </InputGroup>
        {(parsed.place || parsed.level) && (
          <div className="flex flex-wrap gap-1.5">
            {parsed.place && (
              <Badge variant="secondary" className="gap-1 pr-0.5">
                <MapPinIcon />
                {parsed.place.label}
                <Button variant="ghost" size="icon-xs" className="size-4 rounded-full" aria-label="Abaikan lokasi" onClick={() => setDropPlace(true)}>
                  <XIcon />
                </Button>
              </Badge>
            )}
            {parsed.level && (
              <Badge variant="secondary" className="gap-1 pr-0.5">
                <GraduationCapIcon />
                {parsed.level}
                <Button variant="ghost" size="icon-xs" className="size-4 rounded-full" aria-label="Abaikan jenjang" onClick={() => setDropLevel(true)}>
                  <XIcon />
                </Button>
              </Badge>
            )}
          </div>
        )}
      </div>

      {results == null ? (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <Button key={ex} variant="outline" size="sm" onClick={() => change(ex)}>
              {ex}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {formatNumber(results.length)} formasi · {formatNumber(sum(results))} kursi
          </p>
          <FormasiList
            key={dq + String(dropPlace) + String(dropLevel)}
            data={data}
            rows={results}
            onOpen={openFormasi}
            highlight={highlight}
            empty={
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <SearchXIcon />
                  </EmptyMedia>
                  <EmptyTitle>Tidak ada hasil untuk “{q}”</EmptyTitle>
                </EmptyHeader>
                {parsed.place && (
                  <EmptyContent>
                    <Button variant="outline" onClick={() => setDropPlace(true)}>
                      Cari di seluruh Indonesia
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            }
          />
        </div>
      )}
    </div>
  )
}
