import { useMemo } from "react"
import { ArrowRightIcon, BanknoteIcon, BookmarkIcon, Building2Icon, CompassIcon, GraduationCapIcon, LayersIcon, MapIcon, SearchIcon } from "lucide-react"

import { IndonesiaMap } from "@/components/indonesia-map"
import { BarRow } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item"
import { go, href } from "@/lib/router"
import { useMajor, useSaved } from "@/lib/store"
import { formatNumber, formatPay, majorLabel, provinceName, provincePath, regencyPath, seatsBy, titleCase, type Dataset } from "@/lib/formasi"
import { payRange, sum, useScopedRows } from "./common"

export function Home({ data }: { data: Dataset }) {
  const [major] = useMajor()
  const { saved } = useSaved()
  const rows = useScopedRows(data)
  const total = sum(rows)
  const byProv = useMemo(() => seatsBy(rows, (r) => r.province), [rows])
  const topReg = useMemo(
    () => [...seatsBy(rows.filter((r) => r.regency), (r) => `${r.province}|${r.regency}`).entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    [rows]
  )
  const topTitles = useMemo(() => [...seatsBy(rows, (r) => r.title).entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), [rows])
  const agencies = useMemo(() => new Set(rows.map((r) => r.agency)).size, [rows])
  const regencies = useMemo(() => new Set(rows.map((r) => r.regency).filter(Boolean)).size, [rows])
  const titles = useMemo(() => new Set(rows.map((r) => r.title)).size, [rows])
  const topPay = useMemo(() => payRange(rows)[1], [rows])

  // Someone with a major already gets straight to their list; the wizard is one tap away there.
  const forYou = major != null ? "/mulai/hasil" : "/mulai"
  const features = [
    { path: forYou, icon: CompassIcon, title: "Untukku", stat: "4 pertanyaan" },
    { path: "/peta", icon: MapIcon, title: "Peta", stat: `${formatNumber(regencies)} kab/kota` },
    { path: "/jurusan", icon: GraduationCapIcon, title: "Cek jurusan", stat: `${formatNumber(data.majors.length)} jurusan` },
    { path: "/cari", icon: SearchIcon, title: "Cari", stat: `${formatNumber(titles)} jabatan` },
    { path: "/instansi", icon: Building2Icon, title: "Instansi", stat: `${agencies} instansi` },
    { path: "/gaji", icon: BanknoteIcon, title: "Gaji", stat: `sampai ${formatPay(null, topPay)}` },
    { path: "/geser", icon: LayersIcon, title: "Geser", stat: `${formatNumber(rows.length)} kartu` },
    { path: "/incaran", icon: BookmarkIcon, title: "Incaran", stat: `${saved.length} disimpan` },
  ]

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8 md:py-12">
      <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="font-heading text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance md:text-6xl">
              <span className="text-primary tabular-nums">{formatNumber(total)}</span> kursi CASN 2026 menunggumu
            </h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {major != null ? `Sesuai ${majorLabel(data.majors[major])} · ` : ""}
              {formatNumber(rows.length)} formasi · {agencies} instansi
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="h-12 justify-start gap-3 bg-card px-4 text-muted-foreground"
            render={<a href={href("/cari")} />}
          >
            <SearchIcon data-icon="inline-start" />
            Cari jabatan, kota atau jurusan…
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" render={<a href={href(forYou)} />}>
              <CompassIcon data-icon="inline-start" />
              Rekomendasi untukku
            </Button>
            <Button size="lg" variant="ghost" render={<a href={href("/peta")} />}>
              Buka peta
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>
        <IndonesiaMap data={data} values={byProv} onSelect={(id) => go(provincePath(data, id))} className="-mx-4 sm:mx-0" />
      </section>

      <section aria-label="Fitur" className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-8">
        {features.map((f) => (
          <Item key={f.path} variant="outline" className="group flex-col items-start gap-3 bg-card p-4 hover:border-primary/40 active:bg-accent" render={<a href={href(f.path)} />}>
            <f.icon className="size-5 text-muted-foreground group-hover:text-primary" aria-hidden />
            <ItemContent className="gap-0.5">
              <ItemTitle>{f.title}</ItemTitle>
              <ItemDescription className="text-xs tabular-nums">{f.stat}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kab/kota terbanyak</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 px-2">
            {topReg.map(([key, v], i) => {
              const [prov, reg] = key.split("|")
              return <BarRow key={key} rank={i + 1} label={reg} meta={provinceName(data, prov)} value={v} max={topReg[0][1]} href={regencyPath(data, prov, reg)} />
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Jabatan terbanyak</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 px-2">
            {topTitles.map(([t, v], i) => (
              <BarRow key={t} rank={i + 1} label={titleCase(t)} value={v} max={topTitles[0][1]} href={href("/cari", { q: t })} />
            ))}
          </CardContent>
        </Card>
      </section>
      <p className="text-xs text-muted-foreground">
        Data SSCASN BKN per {new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(data.fetchedAt))} · bukan situs resmi
      </p>
    </div>
  )
}
