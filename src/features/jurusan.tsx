import { useEffect, useMemo, useRef, type ReactNode } from "react"
import { Input as InputPrimitive } from "@ui-sdk/react/input"
import { SearchXIcon } from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { MajorPicker } from "@/components/major-picker"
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
  inIsland,
  ISLANDS,
  majorLabel,
  majorFromParam,
  majorParam,
  matchesAge,
  matchesMajor,
  provinceName,
  provincePath,
  seatsBy,
  SPECIAL_TYPES,
  type Dataset,
} from "@/lib/formasi"
import { sum } from "./common"

function Blank({ children, filled, content, suffix }: { children: ReactNode; filled: boolean; content: ReactNode; suffix?: string }) {
  return (
    <Popover>
      <PopoverTrigger className="inline rounded-md px-1 text-left outline-none transition-colors duration-150 hover:bg-primary-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground">
        <span className={cn("underline decoration-2 underline-offset-[0.18em]", filled ? "decoration-current/60" : "decoration-dashed decoration-current/40 opacity-60")}>{children}</span>
        {suffix}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] font-sans">
        {content}
      </PopoverContent>
    </Popover>
  )
}

export function JurusanFeature({ data }: { data: Dataset }) {
  const [mine, setMajor] = useMajor()
  const { query } = useRoute()
  const param = query.get("jurusan")
  // A few majors share a slug ("&" and "dan"), so keep Jurusanku when it matches.
  const fromUrl = useMemo(() => {
    if (!param) return null
    if (mine != null && majorParam(data, mine) === param) return mine
    return majorFromParam(data, param)
  }, [data, param, mine])
  const major = fromUrl ?? mine
  // The URL and Jurusanku follow each other: a shared link sets Jurusanku, and a pick anywhere (this page or the header) updates the link.
  const lastMine = useRef(mine)
  useEffect(() => {
    const mineChanged = lastMine.current !== mine
    lastMine.current = mine
    if (!mineChanged && fromUrl != null && fromUrl !== mine) setMajor(fromUrl)
    else if (mineChanged || fromUrl == null) setParam("jurusan", mine == null ? null : majorParam(data, mine))
  }, [data, fromUrl, mine, setMajor])
  const age = query.get("usia") ?? ""
  const island = query.get("wilayah")
  const special = query.get("khusus")?.split(",").filter(Boolean) ?? []
  const sort: "seats" | "pay" = query.get("urut") === "gaji" ? "pay" : "seats"
  const setAge = (v: string) => setParam("usia", v || null)
  const setIsland = (v: string | null) => setParam("wilayah", v)
  const setSpecial = (v: string[]) => setParam("khusus", v.join(",") || null)
  const setSort = (v: "seats" | "pay") => setParam("urut", v === "pay" ? "gaji" : null)

  const rows = useMemo(() => {
    const a = age ? Number(age) : null
    return data.rows.filter(
      (r) => matchesMajor(r, major) && matchesAge(r, a) && (!island || inIsland(r, island)) && (r.type === "UMUM" || special.includes(r.type))
    )
  }, [data, major, age, island, query])
  const spread = useMemo(() => [...seatsBy(rows, (r) => r.province).entries()].sort((a, b) => b[1] - a[1]).slice(0, 10), [rows])
  const list = useMemo(
    () => [...rows].sort((a, b) => (sort === "seats" ? b.seats - a.seats : (b.payMax ?? 0) - (a.payMax ?? 0))),
    [rows, sort]
  )
  const islandLabel = island ? ISLANDS.find((i) => i.id === island)!.label : "mana saja"

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
      <section className="flex flex-col gap-8 rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-14">
        <h1 className="font-heading text-[clamp(1.9rem,5.4vw,4rem)] leading-[1.12] font-medium tracking-[-0.03em] text-balance">
          Aku lulusan{" "}
          <Blank suffix="," filled={major != null} content={<MajorPicker data={data} value={major} onChange={setMajor} />}>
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
                style={{ width: age ? `${age.length * 0.6 + 0.3}em` : "3.3em", textDecorationStyle: age ? "solid" : "dashed" }}
              />
            ,
          </span>{" "}
          siap kerja di{" "}
          <Blank
            filled={island != null}
            content={
              <div className="flex flex-col gap-1">
                {[{ id: null, label: "Mana saja" }, ...ISLANDS].map((i) => (
                  <Button key={i.id ?? "any"} variant={island === i.id ? "secondary" : "ghost"} className="justify-start" onClick={() => setIsland(i.id)}>
                    {i.label}
                  </Button>
                ))}
              </div>
            }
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
            <Button variant="outline" onClick={() => { setIsland(null); setAge("") }}>
              Hapus usia dan wilayah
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
            <ToggleGroup value={[sort]} onValueChange={(v) => (v as string[])[0] && setSort((v as string[])[0] as "seats" | "pay")} variant="outline" size="sm" aria-label="Urutkan">
              <ToggleGroupItem value="seats">Kursi</ToggleGroupItem>
              <ToggleGroupItem value="pay">Gaji</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <FormasiList key={`${major}-${sort}-${island}`} data={data} rows={list} onOpen={openFormasi} />
        </section>
      )}
    </div>
  )
}
