import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { SearchIcon, SearchXIcon } from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { IndonesiaMap } from "@/components/indonesia-map"
import { BarRow, FormasiList, PageTitle } from "@/components/shell"
import { Badge } from "@/components/ui/badge"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { go, href } from "@/lib/router"
import {
  agencyShort,
  CENTROIDS,
  formatNumber,
  formatPay,
  normalize,
  provinceFromSlug,
  provinceName,
  provincePath,
  regencyFromSlug,
  regencyPath,
  seatsBy,
  SPECIAL_PLACES,
  type Dataset,
  type Formasi,
} from "@/lib/formasi"
import { MineSwitch, payRange, sum, useScopedRows } from "./common"

const PROVINCE_LEVEL = "__prov"

function Crumbs({ data, prov, reg }: { data: Dataset; prov?: string; reg?: string }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href={href("/peta")}>Peta</BreadcrumbLink>
        </BreadcrumbItem>
        {prov && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {reg ? <BreadcrumbLink href={provincePath(data, prov)}>{provinceName(data, prov)}</BreadcrumbLink> : <BreadcrumbPage>{provinceName(data, prov)}</BreadcrumbPage>}
            </BreadcrumbItem>
          </>
        )}
        {reg && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{reg === PROVINCE_LEVEL ? "Tingkat provinsi" : reg}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function Stats({ rows }: { rows: Formasi[] }) {
  const [lo, hi] = payRange(rows)
  const items = [
    { label: "Kursi", value: formatNumber(sum(rows)) },
    { label: "Formasi", value: formatNumber(rows.length) },
    { label: "Instansi", value: formatNumber(new Set(rows.map((r) => r.agency)).size) },
    { label: "Gaji", value: formatPay(lo, hi) },
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((s) => (
        <Card key={s.label} size="sm" className="gap-1 px-4">
          <dt className="text-xs text-muted-foreground">{s.label}</dt>
          <dd className="text-base font-semibold break-words tabular-nums sm:text-lg">{s.value}</dd>
        </Card>
      ))}
    </dl>
  )
}

function FilteredList({ data, rows, placeholder, showUnit }: { data: Dataset; rows: Formasi[]; placeholder: string; showUnit?: boolean }) {
  const [q, setQ] = useState("")
  const [agency, setAgency] = useState("")
  const dq = useDeferredValue(normalize(q.trim()))
  const agencies = useMemo(() => [...seatsBy(rows, (r) => r.agency).entries()].sort((a, b) => b[1] - a[1]).slice(0, 6), [rows])
  const list = useMemo(() => {
    const words = dq.split(/\s+/).filter(Boolean)
    return rows
      .filter((r) => (!agency || r.agency === agency) && (!words.length || words.every((w) => normalize(`${r.title} ${r.agency} ${r.location}`).includes(w))))
      .sort((a, b) => b.seats - a.seats)
  }, [rows, dq, agency])
  return (
    <div className="flex flex-col gap-3">
      <InputGroup className="bg-card">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Saring formasi" />
      </InputGroup>
      {agencies.length > 1 && (
        <ToggleGroup value={agency ? [agency] : []} onValueChange={(v) => setAgency((v as string[])[0] ?? "")} spacing={1} className="flex-wrap" aria-label="Instansi">
          {agencies.map(([a, v]) => (
            <ToggleGroupItem key={a} value={a} size="sm" variant="outline" className="gap-1.5">
              {agencyShort(a)}
              <span className="text-muted-foreground tabular-nums">{formatNumber(v)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <FormasiList
        key={dq + agency}
        data={data}
        rows={list}
        onOpen={openFormasi}
        showUnit={showUnit}
        empty={
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchXIcon />
              </EmptyMedia>
              <EmptyTitle>Tidak ada formasi</EmptyTitle>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  )
}

function Overview({ data, rows }: { data: Dataset; rows: Formasi[] }) {
  const by = useMemo(() => seatsBy(rows, (r) => r.province), [rows])
  const ranking = useMemo(() => Object.keys(CENTROIDS).map((id) => [id, by.get(id) ?? 0] as const).filter(([, v]) => v).sort((a, b) => b[1] - a[1]), [by])
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <PageTitle sub={`${formatNumber(sum(rows))} kursi di ${ranking.length} provinsi`}>Pilih provinsi</PageTitle>
        <MineSwitch data={data} />
      </div>
      <IndonesiaMap data={data} values={by} onSelect={(id) => go(provincePath(data, id))} className="-mx-4 sm:mx-0" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs text-muted-foreground">Lintas provinsi</span>
        {SPECIAL_PLACES.map((id) => (
          <Badge key={id} variant="outline" className="h-7 gap-2 px-3 hover:bg-accent" render={<a href={provincePath(data, id)} />}>
            {provinceName(data, id).replace("Regional ", "")}
            <span className="text-muted-foreground tabular-nums">{formatNumber(by.get(id) ?? 0)}</span>
          </Badge>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Semua provinsi</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-1 px-2 md:grid-cols-2">
          {ranking.map(([id, v], i) => (
            <BarRow key={id} rank={i + 1} label={provinceName(data, id)} value={v} max={ranking[0][1]} href={provincePath(data, id)} />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function Province({ data, rows, prov }: { data: Dataset; rows: Formasi[]; prov: string }) {
  const provRows = useMemo(() => rows.filter((r) => r.province === prov), [rows, prov])
  const regs = useMemo(() => {
    const m = seatsBy(provRows, (r) => r.regency || PROVINCE_LEVEL)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [provRows])
  const count = useMemo(() => seatsBy(provRows.map((r) => ({ ...r, seats: 1 })), (r) => r.regency || PROVINCE_LEVEL), [provRows])
  const isRegional = SPECIAL_PLACES.includes(prov)
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <Crumbs data={data} prov={prov} />
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <PageTitle>{provinceName(data, prov)}</PageTitle>
        <MineSwitch data={data} />
      </div>
      <Stats rows={provRows} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {!isRegional && regs.length > 0 && (
          <Card className="lg:sticky lg:top-32">
            <CardHeader>
              <CardTitle>Kab/kota</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 px-2 lg:max-h-[60svh] lg:overflow-y-auto lg:overscroll-contain">
              {regs.map(([reg, v]) => (
                <BarRow
                  key={reg}
                  label={reg === PROVINCE_LEVEL ? "Tingkat provinsi" : reg.replace(/^Kab\. /, "")}
                  meta={`${formatNumber(count.get(reg) ?? 0)} formasi`}
                  value={v}
                  max={regs[0][1]}
                  href={regencyPath(data, prov, reg === PROVINCE_LEVEL ? "" : reg)}
                />
              ))}
            </CardContent>
          </Card>
        )}
        <FilteredList key={prov} data={data} rows={provRows} placeholder={`Saring formasi di ${provinceName(data, prov)}…`} />
      </div>
    </div>
  )
}

function Regency({ data, rows, prov, reg }: { data: Dataset; rows: Formasi[]; prov: string; reg: string }) {
  const regRows = useMemo(() => rows.filter((r) => r.province === prov && (reg === PROVINCE_LEVEL ? !r.regency : r.regency === reg)), [rows, prov, reg])
  const siblings = useMemo(
    () => [...seatsBy(rows.filter((r) => r.province === prov && r.regency && r.regency !== reg), (r) => r.regency).entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    [rows, prov, reg]
  )
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <Crumbs data={data} prov={prov} reg={reg} />
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <PageTitle sub={provinceName(data, prov)}>{reg === PROVINCE_LEVEL ? "Tingkat provinsi" : reg}</PageTitle>
        <MineSwitch data={data} />
      </div>
      <Stats rows={regRows} />
      <FilteredList key={reg} data={data} rows={regRows} placeholder="Saring jabatan atau unit kerja…" showUnit />
      {siblings.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm text-muted-foreground">Kab/kota lain di {provinceName(data, prov)}</h2>
          <div className="flex flex-wrap gap-2">
            {siblings.map(([r, v]) => (
              <Badge key={r} variant="outline" className="h-7 gap-2 px-3 hover:bg-accent" render={<a href={regencyPath(data, prov, r)} />}>
                {r.replace(/^Kab\. /, "")}
                <span className="text-muted-foreground tabular-nums">{formatNumber(v)}</span>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchXIcon />
          </EmptyMedia>
          <EmptyTitle>Wilayah tidak ditemukan</EmptyTitle>
        </EmptyHeader>
      </Empty>
    </div>
  )
}

export function MapFeature({ data, segments }: { data: Dataset; segments: string[] }) {
  const rows = useScopedRows(data)
  const [, provSlug, regSlug] = segments
  const prov = provSlug ? provinceFromSlug(data, provSlug) : null
  const reg = prov != null && regSlug ? regencyFromSlug(data, prov, regSlug) : null

  // Old links used province ids and full names; settle on the slug URL.
  const canonical = prov == null ? null : regSlug && reg != null ? regencyPath(data, prov, reg) : regSlug ? null : provincePath(data, prov)
  useEffect(() => {
    if (canonical && canonical !== location.pathname) history.replaceState(null, "", canonical + location.search)
  }, [canonical])

  if (provSlug && prov == null) return <NotFound />
  if (prov && regSlug) return reg == null ? <NotFound /> : <Regency data={data} rows={rows} prov={prov} reg={reg || PROVINCE_LEVEL} />
  if (prov) return <Province data={data} rows={rows} prov={prov} />
  return <Overview data={data} rows={rows} />
}
