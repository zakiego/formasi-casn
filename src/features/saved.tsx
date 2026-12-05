import { useMemo, useState } from "react"
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"
import { BookmarkIcon, CheckIcon, LayersIcon, MapIcon, Trash2Icon } from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { AgencyLogo, PageTitle } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item } from "@/components/ui/item"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { href } from "@/lib/router"
import { useMajor, useSaved } from "@/lib/store"
import { agencyShort, EXTRA_DOCS, formatAge, formatNumber, formatPay, isOpenToDisabled, matchesMajor, placeLabel, titleCase, type Dataset, type Formasi } from "@/lib/formasi"
import { sum } from "./common"

const MAX_COMPARE = 3

export function SavedFeature({ data }: { data: Dataset }) {
  const { saved, remove, add } = useSaved()
  const [major] = useMajor()
  const [picked, setPicked] = useState<string[]>([])
  const byId = useMemo(() => new Map(data.rows.map((r) => [r.id, r])), [data])
  const rows = saved.map((id) => byId.get(id)).filter((r): r is Formasi => !!r)
  const compare = picked.map((id) => byId.get(id)).filter((r): r is Formasi => !!r)

  if (rows.length === 0)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>Belum ada incaran</EmptyTitle>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center">
            <Button variant="outline" render={<a href={href("/geser")} />}>
              <LayersIcon data-icon="inline-start" />
              Geser kartu
            </Button>
            <Button variant="outline" render={<a href={href("/peta")} />}>
              <MapIcon data-icon="inline-start" />
              Buka peta
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    )

  const togglePick = (id: string, on: boolean) =>
    setPicked((p) => (on ? (p.length >= MAX_COMPARE ? p : [...p, id]) : p.filter((x) => x !== id)))

  const facts: [string, (r: Formasi) => string][] = [
    ["Instansi", (r) => agencyShort(r.agency)],
    ["Penempatan", (r) => placeLabel(data, r)],
    ["Kursi", (r) => formatNumber(r.seats)],
    ["Gaji", (r) => formatPay(r.payMin, r.payMax)],
    ["Usia", (r) => formatAge(r.ageMin, r.ageMax)],
    ["Jenis", (r) => titleCase(r.type)],
    ["Jurusan diterima", (r) => String(r.majors.length)],
    ["Syarat tambahan", (r) => EXTRA_DOCS.filter((d) => r.extraDocs.includes(d.value)).map((d) => d.label).join(", ") || "–"],
    ["Disabilitas", (r) => (isOpenToDisabled(r) ? "Terbuka" : "–")],
    ...(major != null ? [["Cocok jurusanku", (r: Formasi) => (matchesMajor(r, major) ? "Ya" : "Tidak")] as [string, (r: Formasi) => string]] : []),
  ]

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <PageTitle sub={`${rows.length} formasi · ${formatNumber(sum(rows))} kursi`}>Incaran</PageTitle>

      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const on = picked.includes(r.id)
          return (
            <Item key={r.id} variant="outline" render={<li />} className="flex-nowrap gap-3 bg-card py-2 pr-2 pl-3">
              <Checkbox
                checked={on}
                disabled={!on && picked.length >= MAX_COMPARE}
                onCheckedChange={(c) => togglePick(r.id, !!c)}
                aria-label={`Bandingkan ${titleCase(r.title)}, ${placeLabel(data, r)}`}
              />
              <AgencyLogo agency={r.agency} size="md" />
              <ButtonPrimitive onClick={() => openFormasi(r)} className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-md px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:bg-accent">
                <span className="line-clamp-2 w-full text-sm leading-snug font-medium break-words">{titleCase(r.title)}</span>
                <span className="w-full truncate text-xs text-muted-foreground">
                  {agencyShort(r.agency)} · {placeLabel(data, r)}
                </span>
              </ButtonPrimitive>
              <span className="text-sm font-semibold tabular-nums">{formatNumber(r.seats)}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Hapus ${titleCase(r.title)} dari incaran`}
                onClick={() => {
                  remove(r.id)
                  setPicked((p) => p.filter((x) => x !== r.id))
                  toast("Dihapus dari incaran", { action: { label: "Batal", onAction: () => add(r.id) } })
                }}
              >
                <Trash2Icon />
              </Button>
            </Item>
          )
        })}
      </ul>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm text-muted-foreground">
          Bandingkan
          <span className="tabular-nums">
            {compare.length}/{MAX_COMPARE}
          </span>
        </h2>
        {compare.length < 2 ? (
          <Empty className="border py-6">
            <EmptyHeader>
              <EmptyDescription>Centang 2 atau 3 formasi</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-10 w-24 bg-card" />
                  {compare.map((r) => (
                    <TableHead key={r.id} className="min-w-36 py-3 align-top whitespace-normal text-foreground">
                      {titleCase(r.title)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {facts.map(([label, get]) => {
                  const values = compare.map(get)
                  const best = label === "Kursi" ? Math.max(...compare.map((r) => r.seats)) : null
                  return (
                    <TableRow key={label}>
                      <TableCell className="sticky left-0 z-10 bg-card text-xs whitespace-normal text-muted-foreground">{label}</TableCell>
                      {compare.map((r, i) => (
                        <TableCell key={r.id} className="align-top whitespace-normal tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            {values[i]}
                            {best != null && r.seats === best && <CheckIcon className="size-3.5 text-success" aria-label="Terbanyak" />}
                          </span>
                        </TableCell>
                      ))}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
