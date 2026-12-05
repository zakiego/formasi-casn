import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Input as InputPrimitive } from "@ui-sdk/react/input"
import { SearchXIcon } from "lucide-react"

import { clearDocFilter, DocFilter } from "@/components/doc-filter"
import { openFormasi, useIsDesktop } from "@/components/formasi-detail"
import { MajorMenu } from "@/components/major-picker"
import { FormasiList } from "@/components/shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { setParam, useRoute } from "@/lib/router"
import { useMajor } from "@/lib/store"
import { cn } from "@/lib/utils"
import {
  formatNumber,
  ISLANDS,
  majorLabel,
  majorFromParam,
  majorParam,
  jurusanScope,
  matchesDocs,
  matchesMajor,
  matchesScope,
  provinceName,
  provincePath,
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

function RegionMenu({ value: current, onChange }: { value: string | null; onChange: (island: string | null) => void }) {
  // Like MajorMenu: hold the value the panel opened with, so the highlight doesn't jump while it closes.
  const [value] = useState(current)
  return (
    <div className="flex flex-col gap-0.5">
      {[{ id: null, label: "Mana saja" }, ...ISLANDS].map((i) => (
        <Button
          key={i.id ?? "any"}
          variant={value === i.id ? "secondary" : "ghost"}
          aria-pressed={value === i.id}
          className="justify-start"
          onClick={() => onChange(i.id)}
        >
          {i.label}
        </Button>
      ))}
    </div>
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
  // One region here; an unknown or multi-region value (from /mulai) means anywhere.
  const island = ISLANDS.find((i) => i.id === query.get("wilayah"))?.id ?? null
  const special = query.get("khusus")?.split(",").filter(Boolean) ?? []
  const sort: "seats" | "pay" = query.get("urut") === "gaji" ? "pay" : "seats"
  const setAge = (v: string) => setParam("usia", v || null)
  const setIsland = (v: string | null) => setParam("wilayah", v)
  const setSpecial = (v: string[]) => setParam("khusus", v.join(",") || null)
  const setSort = (v: "seats" | "pay") => setParam("urut", v === "pay" ? "gaji" : null)

  // `base` ignores the document filter, so the Syarat button can count what it would hide.
  const { base, rows } = useMemo(() => {
    const scope = jurusanScope(query)
    const base = data.rows.filter((r) => matchesMajor(r, major) && matchesScope(r, { ...scope, skip: [], disabled: false }))
    return { base, rows: base.filter((r) => matchesDocs(r, scope)) }
  }, [data, major, query])
  const spread = useMemo(() => [...seatsBy(rows, (r) => r.province).entries()].sort((a, b) => b[1] - a[1]).slice(0, 10), [rows])
  const list = useMemo(
    () => [...rows].sort((a, b) => (sort === "seats" ? b.seats - a.seats : (b.payMax ?? 0) - (a.payMax ?? 0))),
    [rows, sort]
  )
  const islandLabel = island ? ISLANDS.find((i) => i.id === island)?.label ?? "mana saja" : "mana saja"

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
            filled={island != null}
            label="Pilih wilayah"
            sentence={sentence}
            content={(close) => <RegionMenu value={island} onChange={(next) => { setIsland(next); close() }} />}
          >
            {islandLabel}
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
            <Button variant="outline" onClick={() => { setIsland(null); setAge(""); clearDocFilter() }}>
              Hapus usia, wilayah dan syarat
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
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
          </div>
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
          <FormasiList key={`${major}-${sort}-${island}-${rows.length}`} data={data} rows={list} onOpen={openFormasi} />
        </section>
      )}
    </div>
  )
}
