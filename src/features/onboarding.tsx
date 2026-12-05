import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  ArrowLeftIcon,
  PencilIcon,
  SearchXIcon,
  UserRoundIcon,
} from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { MajorPicker } from "@/components/major-picker"
import { FormasiList, FormasiRow, PageTitle } from "@/components/shell"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { agencyShort } from "@/lib/agencies"
import { slugify } from "@/lib/meta"
import { go, href, setParam, useRoute } from "@/lib/router"
import { useMajor, useProfile, type Profile } from "@/lib/store"
import {
  formatNumber,
  inIsland,
  ISLANDS,
  majorFromParam,
  majorParam,
  majorLabel,
  matchesAge,
  matchesMajor,
  provinceFromSlug,
  provinceName,
  provinceSlug,
  seatsBy,
  SPECIAL_PLACES,
  SPECIAL_TYPES,
  type Dataset,
  type Formasi,
} from "@/lib/formasi"
import { sum } from "./common"
import { sortByPay } from "./gaji"

const islandIds: string[] = ISLANDS.map((i) => i.id)
const specialValues: string[] = SPECIAL_TYPES.map((s) => s.value)

/** The provinces of an island, by id, without the Regional and "Ditentukan instansi" places. */
export function islandProvinces(data: Dataset, islandId: string) {
  const island = ISLANDS.find((i) => i.id === islandId)
  return Object.keys(data.provinces)
    .filter((id) => !SPECIAL_PLACES.includes(id) && !!island?.test(id))
    .sort((a, b) => provinceName(data, a).localeCompare(provinceName(data, b)))
}

/** Keeps only the provinces that sit in one of the chosen islands. */
const provincesIn = (islands: string[], provinces: string[]) =>
  provinces.filter((id) =>
    islands.some((i) => ISLANDS.find((x) => x.id === i)?.test(id))
  )

/** Profile from the URL, so a results link can be shared. Unknown values are dropped. */
export function profileFromQuery(
  data: Dataset,
  query: URLSearchParams
): Profile {
  const list = (key: string, allowed: string[]) =>
    (query.get(key)?.split(",") ?? []).filter((v) => allowed.includes(v))
  const islands = list("wilayah", islandIds)
  const provinces = (query.get("provinsi")?.split(",") ?? [])
    .map((slug) => provinceFromSlug(data, slug))
    .filter((id): id is string => id != null && !SPECIAL_PLACES.includes(id))
  return {
    age: query.get("usia")?.replace(/\D/g, "").slice(0, 2) ?? "",
    islands,
    provinces: provincesIn(islands, provinces),
    special: list("khusus", specialValues),
  }
}

export function majorFromQuery(
  data: Dataset,
  query: URLSearchParams,
  mine: number | null = null
) {
  return majorFromParam(data, query.get("jurusan"), mine)
}

const PROFILE_KEYS = ["jurusan", "usia", "wilayah", "provinsi", "khusus"]

function profileQuery(data: Dataset, major: number | null, p: Profile) {
  return {
    jurusan: major == null ? null : majorParam(data, major),
    usia: p.age || null,
    wilayah: p.islands.join(",") || null,
    provinsi: p.provinces.map((id) => provinceSlug(data, id)).join(",") || null,
    khusus: p.special.join(",") || null,
  }
}

/**
 * Whether a row sits where this person wants to work. Picking provinces narrows
 * their island to them, but keeps the island's Regional seats, since those can
 * be placed in any of its provinces.
 */
function inRegion(r: Formasi, p: Profile) {
  // No region, or all six without provinces, means anywhere, including seats the agency places itself.
  if (p.islands.length === 0) return true
  if (p.islands.length === ISLANDS.length && p.provinces.length === 0)
    return true
  return p.islands.some((id) => {
    if (!inIsland(r, id)) return false
    const island = ISLANDS.find((i) => i.id === id)!
    const picked = p.provinces.filter((prov) => island.test(prov))
    return (
      picked.length === 0 ||
      r.province === island.regional ||
      picked.includes(r.province)
    )
  })
}

/** Formations this person can apply to: their major, their age, the regions they chose, and general or their special types. */
export function eligibleRows(
  data: Dataset,
  major: number | null,
  p: Profile
): Formasi[] {
  const age = p.age ? Number(p.age) : null
  return data.rows.filter(
    (r) =>
      matchesMajor(r, major) &&
      matchesAge(r, age) &&
      inRegion(r, p) &&
      (r.type === "UMUM" || p.special.includes(r.type))
  )
}

const payOf = (r: Formasi) => r.payMax || r.payMin || 0

/**
 * Best match first: more seats and higher pay both count, seats a little more.
 * A special formation the person opted into gets a boost, since fewer people compete for it.
 */
export function rankRows(rows: Formasi[]): Formasi[] {
  let maxSeats = 1
  let maxPay = 1
  for (const r of rows) {
    maxSeats = Math.max(maxSeats, r.seats)
    maxPay = Math.max(maxPay, payOf(r))
  }
  const score = (r: Formasi) =>
    (0.6 * Math.log1p(r.seats)) / Math.log1p(maxSeats) +
    (0.4 * payOf(r)) / maxPay +
    (r.type === "UMUM" ? 0 : 0.25)
  return rows
    .map((r) => [r, score(r)] as const)
    .sort(([a, x], [b, y]) => y - x || b.seats - a.seats)
    .map(([r]) => r)
}

/**
 * The best match, then the row with the most seats and the one with the highest pay,
 * each only when it beats the best match on that count, so every label is true.
 */
export function topPicks(ranked: Formasi[]): { label: string; row: Formasi }[] {
  const top = ranked[0]
  if (!top) return []
  const out = [{ label: "Paling cocok", row: top }]
  const most = (label: string, value: (r: Formasi) => number) => {
    let pick = top
    for (const r of ranked) if (value(r) > value(pick)) pick = r
    if (!out.some((o) => o.row === pick)) out.push({ label, row: pick })
  }
  most("Kursi terbanyak", (r) => r.seats)
  most("Gaji tertinggi", payOf)
  return out
}

const chip =
  "h-9 border border-current/25 px-3 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground data-[pressed]:bg-primary-foreground data-[pressed]:text-primary"

function Wizard({ data }: { data: Dataset }) {
  const [myMajor, setMyMajor] = useMajor()
  const [stored, setStored] = useProfile()
  const { query } = useRoute()
  const fromLink = PROFILE_KEYS.some((k) => query.has(k))
  const [step, setStep] = useState(0)
  const [major, setLocalMajor] = useState(
    () => majorFromQuery(data, query, myMajor) ?? myMajor
  )
  const [p, setDraft] = useState<Profile>(() =>
    fromLink ? profileFromQuery(data, query) : stored
  )
  // Keep every answer, so leaving halfway doesn't lose it.
  const setP = (next: Profile) => {
    setDraft(next)
    setStored(next)
  }
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (step > 0 && document.activeElement?.tagName !== "INPUT")
      heading.current?.focus()
  }, [step])
  const setMajor = (m: number | null) => {
    setLocalMajor(m)
    setMyMajor(m)
  }
  const seats = useMemo(
    () => sum(eligibleRows(data, major, p)),
    [data, major, p]
  )

  const filled = [
    major != null,
    !!p.age,
    p.islands.length > 0,
    p.special.length > 0,
  ][step]
  const last = step === 3
  const next = () => {
    if (!last) return setStep(step + 1)
    go("/mulai/hasil", profileQuery(data, major, p))
  }

  const steps: { title: string; control: ReactNode }[] = [
    {
      title: "Kamu lulusan apa?",
      control: (
        <div className="max-w-md rounded-lg bg-card text-foreground">
          <MajorPicker
            data={data}
            value={major}
            onChange={setMajor}
            className="h-11 text-base"
          />
        </div>
      ),
    },
    {
      title: "Umurmu berapa?",
      control: (
        <div className="flex items-center gap-3">
          <Input
            aria-label="Usia"
            inputMode="numeric"
            placeholder="25"
            autoFocus
            value={p.age}
            onChange={(e) =>
              setP({ ...p, age: e.target.value.replace(/\D/g, "").slice(0, 2) })
            }
            onKeyDown={(e) => e.key === "Enter" && next()}
            className="h-11 w-24 bg-card text-center text-base text-foreground tabular-nums"
          />
          <span className="text-lg opacity-80">tahun</span>
        </div>
      ),
    },
    {
      title: "Mau ditempatkan di mana?",
      control: (
        <div className="flex flex-col gap-6">
          <ToggleGroup
            multiple
            value={p.islands}
            onValueChange={(v) => {
              const islands = v as string[]
              setP({
                ...p,
                islands,
                provinces: provincesIn(islands, p.provinces),
              })
            }}
            spacing={2}
            className="flex-wrap"
            aria-label="Wilayah"
          >
            {ISLANDS.map((i) => (
              <ToggleGroupItem key={i.id} value={i.id} className={chip}>
                {i.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {/* Six islands is anywhere, so provinces only narrow a shorter pick. */}
          {p.islands.length < ISLANDS.length &&
            p.islands.map((id) => {
              const island = ISLANDS.find((i) => i.id === id)!
              const own = islandProvinces(data, id)
              return (
                <div key={id} className="flex flex-col gap-2">
                  <p className="text-sm opacity-80">
                    Provinsi di {island.label} (opsional)
                  </p>
                  <ToggleGroup
                    multiple
                    value={p.provinces.filter((prov) => own.includes(prov))}
                    onValueChange={(v) =>
                      setP({
                        ...p,
                        provinces: [
                          ...p.provinces.filter((prov) => !own.includes(prov)),
                          ...(v as string[]),
                        ],
                      })
                    }
                    spacing={2}
                    className="flex-wrap"
                    aria-label={`Provinsi di ${island.label}`}
                  >
                    {own.map((prov) => (
                      <ToggleGroupItem
                        key={prov}
                        value={prov}
                        size="sm"
                        className={chip}
                      >
                        {provinceName(data, prov)}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              )
            })}
          {p.provinces.length > 0 && (
            <p className="text-sm opacity-80">
              Kursi Regional tetap ikut, karena penempatannya bisa di provinsi
              mana saja di pulaunya.
            </p>
          )}
        </div>
      ),
    },
    {
      title: "Ada formasi khusus untukmu?",
      control: (
        <ToggleGroup
          multiple
          value={p.special}
          onValueChange={(v) => setP({ ...p, special: v as string[] })}
          spacing={2}
          className="flex-wrap"
          aria-label="Formasi khusus"
        >
          {SPECIAL_TYPES.map((s) => (
            <ToggleGroupItem key={s.value} value={s.value} className={chip}>
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ),
    },
  ]

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 py-8 md:py-12">
      <section className="flex min-h-[26rem] flex-col gap-8 rounded-3xl bg-primary px-6 py-8 text-primary-foreground [--ring:var(--primary-foreground)] md:px-12 md:py-12">
        <p className="text-sm tabular-nums opacity-80">{step + 1} dari 4</p>
        <div
          key={step}
          className="flex flex-1 animate-in flex-col gap-6 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] fade-in-0 slide-in-from-bottom-1 motion-reduce:slide-in-from-bottom-0"
        >
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-heading text-[clamp(1.75rem,5vw,3rem)] leading-[1.1] font-medium tracking-[-0.03em] text-balance outline-none"
          >
            {steps[step].title}
          </h1>
          {steps[step].control}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-current/20 pt-6">
          <p className="flex items-baseline gap-2" aria-live="polite">
            <span className="font-heading text-4xl leading-none font-semibold tracking-[-0.03em] tabular-nums">
              {formatNumber(seats)}
            </span>
            <span className="text-sm opacity-80">kursi cocok</span>
          </p>
          <div className="ml-auto flex gap-2">
            {step > 0 && (
              <Button
                variant="ghost"
                className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeftIcon data-icon="inline-start" />
                Kembali
              </Button>
            )}
            <Button variant="secondary" disabled={major == null} onClick={next}>
              {last
                ? "Lihat rekomendasi"
                : filled || step === 0
                  ? "Lanjut"
                  : "Lewati"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}

const ALL_AGENCIES = "semua"

const REC_SORTS = [
  { value: "cocok", label: "Paling cocok" },
  { value: "kursi", label: "Kursi" },
  { value: "gaji", label: "Gaji" },
] as const

type RecSort = (typeof REC_SORTS)[number]["value"]

function Results({ data }: { data: Dataset }) {
  const [myMajor] = useMajor()
  const [stored] = useProfile()
  const { query } = useRoute()
  const major = majorFromQuery(data, query, myMajor) ?? myMajor
  // Opening a formation adds ?f=, which shouldn't redo the ranking.
  const key = PROFILE_KEYS.map((k) => query.get(k)).join("|")
  const p = useMemo(
    () =>
      PROFILE_KEYS.some((k) => query.has(k))
        ? profileFromQuery(data, query)
        : stored,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, stored]
  )
  const sort: RecSort =
    REC_SORTS.find((s) => s.value === query.get("urut"))?.value ?? "cocok"
  const eligible = useMemo(
    () => (major == null ? [] : eligibleRows(data, major, p)),
    [data, major, p]
  )
  // Agencies among the eligible rows, most seats first. ?instansi= narrows the picks and the list to one.
  const agencies = useMemo(
    () => [...seatsBy(eligible, (r) => r.agency)].sort((a, b) => b[1] - a[1]),
    [eligible]
  )
  const agency =
    agencies.find(([a]) => slugify(a) === query.get("instansi"))?.[0] ?? null
  const rows = useMemo(
    () => (agency ? eligible.filter((r) => r.agency === agency) : eligible),
    [eligible, agency]
  )
  const ranked = useMemo(() => rankRows(rows), [rows])
  // Short lists skip the picks, since they'd only repeat the list.
  const picks = useMemo(
    () => (rows.length > 5 ? topPicks(ranked) : []),
    [rows, ranked]
  )
  const list = useMemo(() => {
    const sorted =
      sort === "cocok"
        ? ranked
        : sortByPay(rows, sort === "kursi" ? "kursi" : "maks", false)
    return sorted.filter((r) => !picks.some((p) => p.row === r))
  }, [sort, ranked, rows, picks])
  const edit = href("/mulai", profileQuery(data, major, p))

  if (major == null)
    return (
      <div className="px-4">
        <Empty className="mx-auto my-16 max-w-md border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserRoundIcon />
            </EmptyMedia>
            <EmptyTitle>Isi profilmu dulu</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button render={<a href={edit} />}>Mulai</Button>
          </EmptyContent>
        </Empty>
      </div>
    )

  // Regional seats stay in when provinces are picked, so say how many and why.
  const regional =
    p.provinces.length > 0
      ? sum(rows.filter((r) => SPECIAL_PLACES.includes(r.province)))
      : 0

  const summary = [
    majorLabel(data.majors[major]),
    p.age && `${p.age} th`,
    (p.islands.length < ISLANDS.length || p.provinces.length > 0) &&
      p.islands
        .map((id) => {
          const island = ISLANDS.find((i) => i.id === id)!
          const picked = p.provinces.filter((prov) => island.test(prov))
          return picked.length
            ? picked.map((prov) => provinceName(data, prov)).join(", ")
            : island.label
        })
        .join(", "),
    ...p.special.map((v) => SPECIAL_TYPES.find((s) => s.value === v)!.label),
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 md:py-12">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div className="flex flex-col gap-1">
          <PageTitle sub={summary}>Untukmu</PageTitle>
          {regional > 0 && (
            <p className="text-sm text-muted-foreground">
              Termasuk {formatNumber(regional)} kursi Regional, bisa ditempatkan
              di provinsi mana saja di pulaunya.
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="self-start md:self-auto"
          render={<a href={edit} />}
        >
          <PencilIcon data-icon="inline-start" />
          Ubah profil
        </Button>
      </div>

      {agencies.length > 1 && (
        <Select
          value={agency ?? ALL_AGENCIES}
          onValueChange={(v) =>
            setParam("instansi", !v || v === ALL_AGENCIES ? null : slugify(v))
          }
        >
          <SelectTrigger
            aria-label="Instansi"
            className="h-9 w-full max-w-full sm:w-auto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            {/* The item shows its label, so the seat count goes in it, and the trigger shows it too. */}
            {[[ALL_AGENCIES, sum(eligible)] as const, ...agencies].map(
              ([a, seats]) => {
                const label = `${a === ALL_AGENCIES ? "Semua instansi" : agencyShort(a)} · ${formatNumber(seats)} kursi`
                return (
                  <SelectItem key={a} value={a} label={label}>
                    {label}
                  </SelectItem>
                )
              }
            )}
          </SelectContent>
        </Select>
      )}

      {rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Belum ada yang cocok</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          {picks.length > 0 && (
            <section
              aria-label="Pilihan teratas"
              className="flex animate-in flex-col gap-4 duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] fade-in-0 slide-in-from-bottom-1 motion-reduce:slide-in-from-bottom-0"
            >
              {picks.map((pick) => (
                <div key={pick.label} className="flex flex-col gap-1.5">
                  <h2 className="text-sm font-medium text-primary">
                    {pick.label}
                  </h2>
                  <FormasiRow data={data} row={pick.row} onOpen={openFormasi} />
                </div>
              ))}
            </section>
          )}
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm text-muted-foreground tabular-nums">
                {formatNumber(sum(rows))} kursi · {formatNumber(rows.length)}{" "}
                formasi
              </h2>
              <ToggleGroup
                value={[sort]}
                onValueChange={(v) =>
                  (v as string[])[0] &&
                  setParam(
                    "urut",
                    (v as string[])[0] === "cocok" ? null : (v as string[])[0]
                  )
                }
                variant="outline"
                size="sm"
                aria-label="Urutkan"
              >
                {REC_SORTS.map((s) => (
                  <ToggleGroupItem key={s.value} value={s.value}>
                    {s.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <FormasiList
              key={`${sort}-${rows.length}`}
              data={data}
              rows={list}
              onOpen={openFormasi}
            />
          </section>
        </>
      )}
    </div>
  )
}

export function OnboardingFeature({
  data,
  segments,
}: {
  data: Dataset
  segments: string[]
}) {
  return segments[1] === "hasil" ? (
    <Results data={data} />
  ) : (
    <Wizard data={data} />
  )
}
