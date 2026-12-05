import { useMemo } from "react"
import { ArrowDownWideNarrowIcon, ArrowUpNarrowWideIcon } from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { FormasiList, PageTitle } from "@/components/shell"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { setParam, useRoute } from "@/lib/router"
import { formatNumber, formatPay, type Dataset, type Formasi } from "@/lib/formasi"
import { MineSwitch, payRange, useScopedRows } from "./common"

export const PAY_SORTS = [
  { value: "maks", label: "Gaji maks", pick: (r: Formasi) => r.payMax || r.payMin || null },
  { value: "awal", label: "Gaji awal", pick: (r: Formasi) => r.payMin || r.payMax || null },
  { value: "kursi", label: "Kursi", pick: (r: Formasi) => r.seats },
] as const

export type PaySort = (typeof PAY_SORTS)[number]["value"]

/** Sorts by the chosen key. Rows without a value always go last, whatever the direction. */
export function sortByPay(rows: Formasi[], sort: PaySort, asc: boolean): Formasi[] {
  const pick = PAY_SORTS.find((s) => s.value === sort)!.pick
  return rows
    .map((r) => [r, pick(r)] as const)
    .sort(([a, x], [b, y]) => {
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
      return (asc ? x - y : y - x) || b.seats - a.seats
    })
    .map(([r]) => r)
}

export function GajiFeature({ data }: { data: Dataset }) {
  const scoped = useScopedRows(data)
  const { query } = useRoute()
  const sort: PaySort = PAY_SORTS.find((s) => s.value === query.get("urut"))?.value ?? "maks"
  const asc = query.get("arah") === "naik"
  const setSort = (v: PaySort) => setParam("urut", v === "maks" ? null : v)
  const setAsc = (v: boolean) => setParam("arah", v ? "naik" : null)

  const list = useMemo(() => sortByPay(scoped, sort, asc), [scoped, sort, asc])
  const [lo, hi] = useMemo(() => payRange(scoped), [scoped])

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 md:py-12">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <PageTitle sub={`${formatNumber(scoped.length)} formasi · ${formatPay(lo, hi)}`}>Gaji formasi</PageTitle>
        <MineSwitch data={data} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup value={[sort]} onValueChange={(v) => (v as string[])[0] && setSort((v as string[])[0] as PaySort)} variant="outline" size="sm" aria-label="Urutkan">
          {PAY_SORTS.map((s) => (
            <ToggleGroupItem key={s.value} value={s.value}>
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup value={[asc ? "naik" : "turun"]} onValueChange={(v) => (v as string[])[0] && setAsc((v as string[])[0] === "naik")} variant="outline" size="sm" aria-label="Arah urutan">
          <ToggleGroupItem value="turun">
            <ArrowDownWideNarrowIcon aria-hidden />
            Tertinggi
          </ToggleGroupItem>
          <ToggleGroupItem value="naik">
            <ArrowUpNarrowWideIcon aria-hidden />
            Terendah
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <FormasiList key={`${sort}-${asc}-${scoped.length}`} data={data} rows={list} onOpen={openFormasi} />
    </div>
  )
}
