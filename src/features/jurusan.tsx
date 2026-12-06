import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Input as InputPrimitive } from "@ui-sdk/react/input"
import { SearchXIcon } from "lucide-react"

import { clearDocFilter, DocFilter } from "@/components/doc-filter"
import { openFormasi, useIsDesktop } from "@/components/formasi-detail"
import { MajorMenu } from "@/components/major-picker"
import { FormasiList } from "@/components/shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { setParam, setParams, useRoute } from "@/lib/router"
import { useMajor } from "@/lib/store"
import { cn } from "@/lib/utils"
import {
  formatNumber,
  ISLANDS,
  islandProvinces,
  majorLabel,
  majorFromParam,
  majorParam,
  jurusanScope,
  matchesDocs,
  matchesMajor,
  matchesScope,
  normalize,
  placeWord,
  PROVINCE_ALIASES,
  provinceName,
  provincePath,
  provinceSlug,
  seatsBy,
  SPECIAL_TYPES,
  type Dataset,
} from "@/lib/formasi"
import { sum } from "./common"

function Blank({
  children,
  filled,
  label,
  content,
  suffix,
  sentence,
}: {
  children: ReactNode
  filled: boolean
  label: string
  content: (close: () => void) => ReactNode
  suffix?: string
  sentence: HTMLElement | null
}) {
  const [open, setOpen] = useState(false)
  const desktop = useIsDesktop()
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="inline rounded-md px-1 text-left outline-none transition-colors duration-150 hover:bg-primary-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground">
        <span className={cn("underline decoration-2 underline-offset-[0.18em]", filled ? "decoration-current/60" : "decoration-dashed decoration-current/40 opacity-60")}>{children}</span>
        {suffix}
      </PopoverTrigger>
      {/* On a phone the sentence wraps, so a panel under the word would cover
          the rest of it. It opens under the whole sentence instead, as wide as it. */}
      <PopoverContent
        align="start"
        anchor={desktop ? undefined : (sentence ?? undefined)}
        aria-label={label}
        className={cn(
          "max-h-(--available-height) gap-0 p-1 font-sans font-normal tracking-normal text-wrap",
          desktop ? "w-80" : "w-(--anchor-width) max-w-[calc(100vw-2rem)]"
        )}
      >
        {content(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  )
}

type Place = { island: string | null; province: string | null }

// Like MajorMenu: search and list on one surface, each island followed by its provinces.
function RegionMenu({ data, value: current, onChange }: { data: Dataset; value: Place; onChange: (place: Place) => void }) {
  // Hold the value the panel opened with, so the check doesn't jump while it closes.
  const [value] = useState(current)
  const [query, setQuery] = useState("")
  const list = useRef<HTMLDivElement>(null)
  const groups = useMemo(
    () =>
      ISLANDS.map((island) => ({
        island,
        provinces: islandProvinces(data, island.id).map((id) => ({ id, label: provinceName(data, id) })),
      })),
    [data]
  )
  const shown = useMemo(() => {
    const q = normalize(query.trim())
    const hit = (id: string, label: string) => normalize(label).includes(q) || (PROVINCE_ALIASES[id] ?? []).some((a) => a.startsWith(q))
    if (!q) return groups.map((g) => ({ ...g, pickable: true }))
    return groups
      .map((g) => {
        const provinces = g.provinces.filter((p) => hit(p.id, p.label))
        // "bali" or "papua" names a province exactly, so the island steps aside and Enter picks the province.
        const exact = provinces.some((p) => normalize(p.label) === q)
        return { ...g, provinces, pickable: !exact && normalize(g.island.label).includes(q) }
      })
      .filter((g) => g.pickable || g.provinces.length > 0)
  }, [groups, query])
  // A province sits far down the list, so start with the current pick highlighted and in view.
  // The panel is still being placed on the first frame, so scroll on the next one.
  useEffect(() => {
    const frame = requestAnimationFrame(() => list.current?.querySelector("[data-checked=true]")?.scrollIntoView({ block: "nearest" }))
    return () => cancelAnimationFrame(frame)
  }, [])
  // New results start from the top, so the first island label isn't cut off.
  useEffect(() => {
    if (query && list.current) list.current.scrollTop = 0
  }, [query])

  return (
    <Command
      query={query}
      onQueryChange={setQuery}
      defaultValue={value.province ?? value.island ?? "any"}
      filter={false}
      className="size-auto min-h-0 p-0"
    >
      <CommandInput className="text-base md:text-sm" aria-label="Wilayah" placeholder="Cari wilayah…" />
      <CommandList ref={list} className="max-h-63 min-h-0">
        {shown.length === 0 && <CommandEmpty>Wilayah tidak ditemukan</CommandEmpty>}
        {!query.trim() && (
          <CommandGroup>
            <CommandItem value="any" data-checked={value.island == null} onSelect={() => onChange({ island: null, province: null })}>
              Mana saja
            </CommandItem>
          </CommandGroup>
        )}
        {/* While searching, an island that only holds matching provinces is a label, not an option,
            so Enter picks the province that was typed instead of its island. */}
        {shown.map(({ island, provinces, pickable }) => (
          <CommandGroup key={island.id} aria-label={island.label} heading={pickable ? undefined : island.label}>
            {pickable && (
              <CommandItem
                value={island.id}
                data-checked={value.island === island.id && value.province == null}
                className="font-medium"
                onSelect={() => onChange({ island: island.id, province: null })}
              >
                {island.label}
              </CommandItem>
            )}
            {provinces.map((p) => (
              <CommandItem key={p.id} value={p.id} data-checked={value.province === p.id} className={cn(pickable && "pl-5")} onSelect={() => onChange({ island: island.id, province: p.id })}>
                {p.label}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  )
}

export function JurusanFeature({ data }: { data: Dataset }) {
  const [mine, setMajor] = useMajor()
  const { query } = useRoute()
  const param = query.get("jurusan")
  const fromUrl = useMemo(() => majorFromParam(data, param, mine), [data, param, mine])
  const major = fromUrl ?? mine
  // The URL and Jurusanku follow each other: a shared link sets Jurusanku, and a pick anywhere (this page or the header) updates the link.
  const lastMine = useRef(mine)
  useEffect(() => {
    const mineChanged = lastMine.current !== mine
    lastMine.current = mine
    if (!mineChanged && fromUrl != null && fromUrl !== mine) setMajor(fromUrl)
    else if (mineChanged || fromUrl == null) setParam("jurusan", mine == null ? null : majorParam(data, mine))
  }, [data, fromUrl, mine, setMajor])
  const [sentence, setSentence] = useState<HTMLElement | null>(null)
  const age = query.get("usia") ?? ""
  // One island or one province here; an unknown or multi-region value (from /mulai) means anywhere.
  // useRoute gives a new URLSearchParams each render, so key the memo on its text.
  const search = query.toString()
  const scope = useMemo(() => jurusanScope(new URLSearchParams(search), data), [search, data])
  const place: Place = { island: scope.island, province: scope.province }
  const special = query.get("khusus")?.split(",").filter(Boolean) ?? []
  const sort: "seats" | "pay" = query.get("urut") === "gaji" ? "pay" : "seats"
  const setAge = (v: string) => setParam("usia", v || null)
  const setPlace = (v: Place) =>
    setParams({ wilayah: v.province ? null : v.island, provinsi: v.province ? provinceSlug(data, v.province) : null })
  const setSpecial = (v: string[]) => setParam("khusus", v.join(",") || null)
  const setSort = (v: "seats" | "pay") => setParam("urut", v === "pay" ? "gaji" : null)

  // `base` ignores the document filter, so the Syarat button can count what it would hide.
  const { base, rows } = useMemo(() => {
    const base = data.rows.filter((r) => matchesMajor(r, major) && matchesScope(r, { ...scope, skip: [], disabled: false }))
    return { base, rows: base.filter((r) => matchesDocs(r, scope)) }
  }, [data, major, scope])
  const spread = useMemo(() => [...seatsBy(rows, (r) => r.province).entries()].sort((a, b) => b[1] - a[1]).slice(0, 10), [rows])
  const list = useMemo(
    () => [...rows].sort((a, b) => (sort === "seats" ? b.seats - a.seats : (b.payMax ?? 0) - (a.payMax ?? 0))),
    [rows, sort]
  )
  // A province shows its own seats first, then its island's Regional seats in their own section,
  // since those can be placed in this province too.
  const sections = useMemo(() => {
    const regional = ISLANDS.find((i) => i.id === place.island)?.regional
    if (!place.province || !regional) return [{ id: "all", title: "Formasi", hint: null, rows: list }]
    const name = provinceName(data, place.province)
    return [
      { id: place.province, title: name, hint: null, rows: list.filter((r) => r.province !== regional) },
      { id: regional, title: provinceName(data, regional), hint: `Bisa ditempatkan di ${name}`, rows: list.filter((r) => r.province === regional) },
    ].filter((g) => g.rows.length > 0)
  }, [data, list, place.island, place.province])

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
      <section className="flex flex-col gap-8 rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-14">
        <h1 ref={setSentence} className="font-heading text-[clamp(1.9rem,5.4vw,4rem)] leading-[1.12] font-medium tracking-[-0.03em] text-balance">
          Aku lulusan{" "}
          <Blank
            suffix=","
            filled={major != null}
            label="Pilih jurusan"
            sentence={sentence}
            content={(close) => <MajorMenu data={data} value={major} onChange={(next) => { setMajor(next); close() }} />}
          >
            {major != null ? majorLabel(data.majors[major]) : "jurusan apa"}
          </Blank>{" "}
          umur{" "}
          <span className="whitespace-nowrap">
            <InputPrimitive
                aria-label="Usia"
                inputMode="numeric"
                value={age}
                placeholder="berapa"
                onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))}
                className="rounded-md bg-transparent px-0.5 text-center underline decoration-2 underline-offset-[0.18em] outline-none placeholder:text-current placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
                style={{ width: age ? `${age.length}ch` : "3.3em", textDecorationStyle: age ? "solid" : "dashed" }}
              />
            ,
          </span>{" "}
          siap kerja di{" "}
          <Blank
            filled={place.island != null}
            label="Pilih wilayah"
            sentence={sentence}
            content={(close) => <RegionMenu data={data} value={place} onChange={(next) => { setPlace(next); close() }} />}
          >
            {placeWord(data, place) ?? "mana saja"}
          </Blank>
        </h1>
        <div className="flex flex-wrap items-end justify-between gap-6 border-t border-current/20 pt-6">
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1" aria-live="polite">
            <span className="font-heading text-[clamp(2.5rem,10vw,7rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums">{formatNumber(sum(rows))}</span>
            <span className="text-base opacity-80">
              kursi
              <br />
              <span className="tabular-nums">{formatNumber(rows.length)}</span> formasi
            </span>
          </p>
          <ToggleGroup multiple value={special} onValueChange={(v) => setSpecial(v as string[])} spacing={1} className="flex-wrap" aria-label="Formasi khusus">
            {SPECIAL_TYPES.map((s) => (
              <ToggleGroupItem key={s.value} value={s.value} size="sm" className="border border-current/25 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground data-[pressed]:bg-primary-foreground data-[pressed]:text-primary">
                {s.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </section>

      {rows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Belum ada yang cocok</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => { setPlace({ island: null, province: null }); setAge(""); clearDocFilter() }}>
              Hapus usia, wilayah dan syarat
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <section className="flex flex-col gap-4">
          {/* With a province picked, the two sections below already show where the seats are. */}
          {!place.province && <div className="flex flex-col gap-2">
            <h2 className="text-sm text-muted-foreground">Sebaran</h2>
            <ul className="flex flex-wrap gap-2" aria-label="Sebaran">
              {spread.map(([id, v]) => (
                <li key={id}>
                  <Badge variant="outline" className="h-7 gap-2 px-3" render={<a href={provincePath(data, id)} />}>
                    {provinceName(data, id)}
                    <span className="text-muted-foreground tabular-nums">{formatNumber(v)}</span>
                  </Badge>
                </li>
              ))}
            </ul>
          </div>}
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground tabular-nums">{formatNumber(list.length)} formasi</span>
            <div className="flex items-center gap-2">
              <DocFilter base={base} />
              <ToggleGroup value={[sort]} onValueChange={(v) => (v as string[])[0] && setSort((v as string[])[0] as "seats" | "pay")} variant="outline" size="sm" aria-label="Urutkan">
                <ToggleGroupItem value="seats">Kursi</ToggleGroupItem>
                <ToggleGroupItem value="pay">Gaji</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
          {sections.map((g) => (
            <section key={g.id} aria-label={g.title} className="flex flex-col gap-3">
              {place.province && (
                <div className="mt-2 flex flex-col gap-0.5">
                  <h2 className="flex items-baseline gap-2 font-medium">
                    {g.title}
                    <span className="text-sm font-normal text-muted-foreground tabular-nums">{formatNumber(g.rows.length)} formasi</span>
                  </h2>
                  {g.hint && <p className="text-sm text-muted-foreground">{g.hint}</p>}
                </div>
              )}
              <FormasiList key={`${major}-${sort}-${place.province ?? place.island}-${g.rows.length}`} data={data} rows={g.rows} onOpen={openFormasi} />
            </section>
          ))}
        </section>
      )}
    </div>
  )
}
