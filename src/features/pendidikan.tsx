import { useDeferredValue, useMemo, useState } from "react"
import { CheckIcon, SearchIcon, SearchXIcon } from "lucide-react"

import { PageNav } from "@/components/page-nav"
import { BarRow, PageTitle } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { toast } from "@/components/ui/toast"
import { href } from "@/lib/router"
import { useMajor } from "@/lib/store"
import { formatNumber, LEVEL_ORDER, levelFromSlug, levelLabel, levelPath, majorsFromSlug, majorLabel, majorPath, normalize, type Dataset } from "@/lib/formasi"
import { sum } from "./common"
import { FilteredList, Stats } from "./map"

const PAGE = 60

/** Seats open to each major, and to each level (a row counts once per level it accepts). */
function useSeats(data: Dataset) {
  return useMemo(() => {
    const byMajor = new Map<number, number>()
    const byLevel = new Map<string, number>()
    for (const r of data.rows) {
      const levels = new Set<string>()
      for (const m of r.majors) {
        byMajor.set(m, (byMajor.get(m) ?? 0) + r.seats)
        levels.add(data.majorLevels[m])
      }
      for (const l of levels) byLevel.set(l, (byLevel.get(l) ?? 0) + r.seats)
    }
    return { byMajor, byLevel }
  }, [data])
}

function NotFound({ children }: { children: string }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchXIcon />
        </EmptyMedia>
        <EmptyTitle>{children}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  )
}

function Levels({ data }: { data: Dataset }) {
  const { byLevel } = useSeats(data)
  const levels = useMemo(() => {
    const known = [...byLevel.keys()]
    const order = [...LEVEL_ORDER.filter((l) => byLevel.has(l)), ...known.filter((l) => !LEVEL_ORDER.includes(l))]
    return order.map((l) => [l, byLevel.get(l)!] as const)
  }, [byLevel])
  const max = Math.max(...levels.map(([, v]) => v))
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <PageTitle sub={`${formatNumber(sum(data.rows))} kursi`}>Pendidikan</PageTitle>
      <Card>
        <CardContent className="flex flex-col gap-1 px-2">
          {levels.map(([l, v]) => (
            <BarRow key={l} label={levelLabel(l)} value={v} max={max} href={levelPath(l)} />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function Level({ data, level }: { data: Dataset; level: string }) {
  const { byMajor, byLevel } = useSeats(data)
  const [q, setQ] = useState("")
  const [limit, setLimit] = useState(PAGE)
  const dq = useDeferredValue(normalize(q.trim()))
  const majors = useMemo(
    () =>
      data.majors
        .map((m, i) => [i, m] as const)
        .filter(([i, m]) => data.majorLevels[i] === level && byMajor.get(i) && (!dq || normalize(m).includes(dq)))
        .sort((a, b) => byMajor.get(b[0])! - byMajor.get(a[0])!),
    [data, level, byMajor, dq]
  )
  const max = majors.length ? byMajor.get(majors[0][0])! : 0
  const parent = { href: href("/pendidikan"), label: "Semua jenjang" }
  if (!byLevel.has(level)) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
        <PageNav parent={parent} />
        <NotFound>Jenjang tidak ditemukan</NotFound>
      </div>
    )
  }
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <PageNav parent={parent} />
      <PageTitle sub={`${formatNumber(byLevel.get(level)!)} kursi`}>{levelLabel(level)}</PageTitle>
      <InputGroup className="bg-card">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput placeholder="Saring jurusan…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} aria-label="Saring jurusan" />
      </InputGroup>
      {majors.length === 0 ? (
        <NotFound>Tidak ada jurusan</NotFound>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-1 px-2">
            {majors.slice(0, limit).map(([i, m]) => (
              <BarRow key={i} label={majorLabel(m)} value={byMajor.get(i)!} max={max} href={majorPath(data, i)} />
            ))}
            {majors.length > limit && (
              <Button variant="ghost" className="mt-1" onClick={() => setLimit((l) => l + PAGE)}>
                Tampilkan {formatNumber(Math.min(PAGE, majors.length - limit))} lagi
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function Major({ data, level, indexes }: { data: Dataset; level: string; indexes: number[] }) {
  const [mine, setMine] = useMajor()
  const found = indexes.length > 0
  const index = indexes[0]
  const rows = useMemo(() => data.rows.filter((r) => r.majors.some((m) => indexes.includes(m))), [data, indexes])
  const parent = { href: levelPath(level), label: levelLabel(level) }
  if (!found) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
        <PageNav parent={parent} />
        <NotFound>Jurusan tidak ditemukan</NotFound>
      </div>
    )
  }
  const label = majorLabel(data.majors[index])
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <PageNav parent={parent} />
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <PageTitle sub={levelLabel(level)}>{label}</PageTitle>
        {mine != null && indexes.includes(mine) ? (
          <Button variant="secondary" disabled>
            <CheckIcon data-icon="inline-start" />
            Jurusanku
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={() => {
              setMine(index)
              toast(`${label} jadi Jurusanku`)
            }}
          >
            Jadikan Jurusanku
          </Button>
        )}
      </div>
      <Stats rows={rows} />
      <FilteredList key={index} data={data} rows={rows} placeholder="Saring jabatan, instansi atau lokasi…" />
    </div>
  )
}

export function PendidikanFeature({ data, segments }: { data: Dataset; segments: string[] }) {
  const [, levelSlug, majorSlug] = segments
  const level = levelSlug ? levelFromSlug(data, levelSlug) : null
  const indexes = useMemo(() => (level && majorSlug ? majorsFromSlug(data, level, majorSlug) : []), [data, level, majorSlug])
  if (levelSlug && level == null) return <Level data={data} level={levelSlug} />
  if (level && majorSlug) return <Major data={data} level={level} indexes={indexes} />
  if (level) return <Level data={data} level={level} />
  return <Levels data={data} />
}
