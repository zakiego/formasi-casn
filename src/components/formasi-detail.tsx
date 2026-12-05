import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
  ArrowUpRightIcon,
  BanknoteIcon,
  BookmarkIcon,
  BriefcaseIcon,
  CalendarIcon,
  FileTextIcon,
  GraduationCapIcon,
  LinkIcon,
  MapPinIcon,
  UsersIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { AgencyLogo } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"
import { closeParam, openParam } from "@/lib/router"
import { cn } from "@/lib/utils"
import { useMajor, useSaved } from "@/lib/store"
import {
  EXTRA_DOCS,
  formatAge,
  formatNumber,
  formatPay,
  majorLabel,
  majorPath,
  placeLabel,
  regencyPath,
  provinceName,
  provincePath,
  titleCase,
  type Dataset,
  type Formasi,
} from "@/lib/formasi"

export function useIsDesktop() {
  const query = "(min-width: 768px)"
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  return match
}

export const openFormasi = (row: Formasi) => openParam("f", String(row.key))

const SSCASN_URL = "https://sscasn.bkn.go.id/daftar-formasi"

const placeLink = "underline decoration-current/30 underline-offset-2 transition-colors hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"

/** Kab/kota and province, each a link to its own page. */
function Place({ data, row }: { data: Dataset; row: Formasi }): ReactNode {
  const prov = (
    <a href={provincePath(data, row.province)} className={placeLink}>
      {provinceName(data, row.province)}
    </a>
  )
  if (!row.regency) return prov
  return (
    <>
      <a href={regencyPath(data, row.province, row.regency)} className={placeLink}>
        {row.regency}
      </a>
      , {prov}
    </>
  )
}

function Facts({ data, row }: { data: Dataset; row: Formasi }) {
  const facts = [
    { icon: UsersIcon, label: "Kebutuhan", value: `${formatNumber(row.seats)} orang` },
    { icon: BanknoteIcon, label: "Penghasilan", value: formatPay(row.payMin, row.payMax) },
    { icon: CalendarIcon, label: "Usia", value: formatAge(row.ageMin, row.ageMax) },
    { icon: MapPinIcon, label: "Penempatan", value: <Place data={data} row={row} /> },
  ]
  return (
    <dl className="grid grid-cols-2 gap-4">
      {facts.map((f) => (
        <div key={f.label} className="flex min-w-0 flex-col gap-1">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <f.icon className="size-3.5" aria-hidden />
            {f.label}
          </dt>
          <dd className="text-sm font-medium break-words tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Majors({ data, row }: { data: Dataset; row: Formasi }) {
  const [major] = useMajor()
  const [open, setOpen] = useState(false)
  // Jurusanku goes first, so it shows without opening the rest.
  const all = row.majors
    .map((m) => ({ id: m, label: majorLabel(data.majors[m]) }))
    .sort((a, b) => Number(b.id === major) - Number(a.id === major))
  const first = all.slice(0, 6)
  const rest = all.slice(6)
  const chip = (m: { id: number; label: string }) => (
    <li key={m.id}>
      <Badge variant={m.id === major ? "default" : "secondary"} className="h-auto max-w-full text-left whitespace-normal" render={<a href={majorPath(data, m.id)} />}>
        {m.label}
      </Badge>
    </li>
  )
  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <GraduationCapIcon className="size-3.5" aria-hidden />
        Pendidikan ({all.length})
      </h3>
      <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-2">
        <ul className="flex flex-wrap gap-1.5">{first.map(chip)}</ul>
        {rest.length > 0 && (
          <>
            <CollapsibleContent>
              <ul className="flex flex-wrap gap-1.5">{rest.map(chip)}</ul>
            </CollapsibleContent>
            <CollapsibleTrigger render={<Button variant="link" size="sm" className="self-start px-0" />}>
              {open ? "Sembunyikan" : `+${rest.length} jurusan lain`}
            </CollapsibleTrigger>
          </>
        )}
      </Collapsible>
    </div>
  )
}

function Similar({ data, row }: { data: Dataset; row: Formasi }) {
  const similar = useMemo(() => {
    const seen = new Set([placeLabel(data, row)])
    const out: Formasi[] = []
    for (const r of data.rows.filter((r) => r.title === row.title && r.key !== row.key && r.province !== "X").sort((a, b) => b.seats - a.seats)) {
      const p = placeLabel(data, r)
      if (seen.has(p)) continue
      seen.add(p)
      out.push(r)
      if (out.length === 4) break
    }
    return out
  }, [data, row])
  if (!similar.length) return null
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs text-muted-foreground">Jabatan sama di tempat lain</h3>
      <div className="flex flex-col gap-1">
        {similar.map((r) => (
          <Button key={r.key} variant="ghost" className="h-auto justify-between gap-3 px-2 py-2 text-left font-normal" onClick={() => openFormasi(r)}>
            <span className="min-w-0 truncate">{placeLabel(data, r)}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(r.seats)} kursi</span>
          </Button>
        ))}
      </div>
    </div>
  )
}

function Jobdesc({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 220
  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <BriefcaseIcon className="size-3.5" aria-hidden />
        Uraian tugas
      </h3>
      <p className={cn("text-sm leading-relaxed break-words", long && !open && "line-clamp-4")}>{text}</p>
      {long && (
        <Button variant="link" size="sm" className="self-start px-0" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Ringkas" : "Baca selengkapnya"}
        </Button>
      )}
    </div>
  )
}

/** The documents to upload: the extra ones a person might not have first, optional ones last. */
function Documents({ data, row }: { data: Dataset; row: Formasi }) {
  const [open, setOpen] = useState(false)
  const docs = row.requirements
    .map((i) => data.requirements[i])
    .filter(Boolean)
    .sort((a, b) => Number(b.mandatory) - Number(a.mandatory) || Number(!!b.tag) - Number(!!a.tag))
  if (!docs.length) return null
  const long = docs.some((d) => d.text.length > 140)
  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <FileTextIcon className="size-3.5" aria-hidden />
        Dokumen yang diunggah ({docs.length})
      </h3>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
        {docs.map((d) => (
          <li key={`${d.text}-${d.mandatory}`} className="break-words">
            <span className={cn(long && !open && "line-clamp-2")}>
              {d.text}
              {!d.mandatory && <span className="text-muted-foreground"> (opsional)</span>}
            </span>
          </li>
        ))}
      </ol>
      {long && (
        <Button variant="link" size="sm" className="self-start px-0" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Ringkas" : "Baca lengkap"}
        </Button>
      )}
    </div>
  )
}

function Body({ data, row }: { data: Dataset; row: Formasi }) {
  const extra = EXTRA_DOCS.filter((d) => d.value !== "str" && row.extraDocs.includes(d.value))
  const openToDisabled = row.openToDisabled && row.type !== "PENYANDANG DISABILITAS"
  return (
    <div className="flex flex-col gap-5 px-4 pt-4 pb-4">
      {(row.type !== "UMUM" || row.needsStr || openToDisabled || extra.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {row.type !== "UMUM" && <Badge>{titleCase(row.type)}</Badge>}
          {openToDisabled && <Badge variant="secondary">Terbuka untuk disabilitas</Badge>}
          {row.needsStr && <Badge variant="outline">Wajib STR</Badge>}
          {extra.map((d) => (
            <Badge key={d.value} variant="outline">
              Wajib {d.label}
            </Badge>
          ))}
        </div>
      )}
      <Facts data={data} row={row} />
      {row.regency && (
        <Button variant="link" size="sm" className="h-auto self-start px-0 text-left whitespace-normal" render={<a href={regencyPath(data, row.province, row.regency)} />}>
          <MapPinIcon data-icon="inline-start" />
          Semua formasi di {row.regency}
        </Button>
      )}
      {row.jobdesc != null && (
        <>
          <Separator />
          <Jobdesc text={data.jobdescs[row.jobdesc]} />
        </>
      )}
      <Separator />
      <Majors data={data} row={row} />
      {row.requirements.length > 0 && (
        <>
          <Separator />
          <Documents data={data} row={row} />
        </>
      )}
      <Separator />
      <Similar data={data} row={row} />
      <p className="text-xs leading-relaxed break-words text-muted-foreground">{row.location}</p>
    </div>
  )
}

function Actions({ row }: { row: Formasi }) {
  const { has, toggle } = useSaved()
  const saved = has(row.id)
  return (
    <div className="grid w-full grid-cols-2 gap-2">
      <Button
        aria-pressed={saved}
        onClick={() => {
          toggle(row.id)
          toast(saved ? "Dihapus dari incaran" : "Disimpan ke incaran")
        }}
      >
        <BookmarkIcon
          key={String(saved)}
          data-icon="inline-start"
          className={saved ? "fill-current motion-safe:animate-[pop_300ms_cubic-bezier(.34,1.56,.64,1)]" : ""}
        />
        {saved ? "Tersimpan" : "Simpan"}
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          navigator.clipboard?.writeText(location.href).then(
            () => toast("Link disalin"),
            () => toast.error("Gagal menyalin")
          )
        }}
      >
        <LinkIcon data-icon="inline-start" />
        Salin link
      </Button>
      <Button variant="secondary" className="col-span-2" render={<a href={SSCASN_URL} target="_blank" rel="noreferrer" />}>
        Lihat di situs resmi SSCASN
        <ArrowUpRightIcon data-icon="inline-end" />
      </Button>
    </div>
  )
}

export function FormasiDetail({ data, row }: { data: Dataset; row: Formasi | null }) {
  const desktop = useIsDesktop()
  const [shown, setShown] = useState(row)
  useEffect(() => {
    if (row) setShown(row)
  }, [row])
  const open = row != null
  const r = row ?? shown
  const close = () => closeParam("f")

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={(o) => !o && close()}>
        <SheetContent initialFocus="content" className="w-[460px] gap-0 outline-none sm:max-w-[460px]">
          {r && (
            <>
              <SheetHeader className="flex-row items-start gap-3 pr-12">
                <AgencyLogo agency={r.agency} size="lg" />
                <div className="flex min-w-0 flex-col gap-1">
                  <SheetTitle className="break-words">{titleCase(r.title)}</SheetTitle>
                  <SheetDescription className="break-words">{r.agency}</SheetDescription>
                </div>
              </SheetHeader>
              <div key={r.key} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <Body data={data} row={r} />
              </div>
              <SheetFooter className="border-t">
                <Actions row={r} />
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    // The default scroll-snap driver on touch screens keeps a full-screen scroller
    // around the sheet. On iOS a swipe-dismissed sheet came back when the page was
    // scrolled afterwards, so the drawer follows the finger with the pointer driver.
    <Drawer driver="pointer" open={open} onOpenChange={(o) => !o && close()}>
      {/* Focus the panel, not its first link: no stray focus ring, and no jump to that link on a phone. */}
      <DrawerContent initialFocus="content">
        <div aria-hidden className="mx-auto mt-2 h-1 w-12 shrink-0 rounded-full bg-muted-foreground/30" />
        {r && (
          <>
            <DrawerHeader className="flex-row items-start gap-3 text-left group-data-[swipe-axis=y]/drawer-popup:text-left">
              <AgencyLogo agency={r.agency} size="lg" />
              <div className="flex min-w-0 flex-col gap-1">
                <DrawerTitle className="break-words">{titleCase(r.title)}</DrawerTitle>
                <DrawerDescription className="break-words">{r.agency}</DrawerDescription>
              </div>
            </DrawerHeader>
            {/* Keyed by row: a formation opened from "Jabatan sama" starts at the top, collapsed. */}
            <div key={r.key} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <Body data={data} row={r} />
            </div>
            <DrawerFooter className="border-t pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Actions row={r} />
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
