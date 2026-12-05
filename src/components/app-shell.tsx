import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
  BanknoteIcon,
  BookmarkIcon,
  BriefcaseIcon,
  CompassIcon,
  Building2Icon,
  GraduationCapIcon,
  HouseIcon,
  LayersIcon,
  MapIcon,
  MapPinIcon,
  SearchIcon,
} from "lucide-react"

import { MajorMenu } from "@/components/major-picker"
import { Mark } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { CommandDialog, Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { go, useRoute } from "@/lib/router"
import { useMajor, useSaved } from "@/lib/store"
import { agencyPath, agencyShort, majorLabel, normalize, provinceName, provincePath, regencyPath, titleCase, type Dataset } from "@/lib/formasi"
import { cn } from "@/lib/utils"

export const NAV = [
  { path: "/", label: "Beranda", icon: HouseIcon, mobile: false },
  { path: "/mulai", label: "Untukku", icon: CompassIcon, mobile: false },
  { path: "/peta", label: "Peta", icon: MapIcon, mobile: true },
  { path: "/jurusan", label: "Jurusan", icon: GraduationCapIcon, mobile: true },
  { path: "/cari", label: "Cari", icon: SearchIcon, mobile: true },
  { path: "/instansi", label: "Instansi", icon: Building2Icon, mobile: false },
  { path: "/gaji", label: "Gaji", icon: BanknoteIcon, mobile: false },
  { path: "/geser", label: "Geser", icon: LayersIcon, mobile: true },
  { path: "/incaran", label: "Incaran", icon: BookmarkIcon, mobile: true },
] as const

const CLOSES = new Date("2026-12-21T23:59:00+07:00").getTime()

function daysLeft() {
  return Math.max(0, Math.ceil((CLOSES - Date.now()) / 86_400_000))
}

function activeNav(path: string) {
  const first = "/" + (path.split("/")[1] ?? "")
  return NAV.find((n) => n.path === first)?.path ?? "/"
}

function MajorChip({ data }: { data: Dataset }) {
  const [major, setMajor] = useMajor()
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="max-w-56 min-w-0 shrink gap-1.5" />}>
        <GraduationCapIcon data-icon="inline-start" />
        {major != null && <span className="sr-only">Jurusanku: </span>}
        <span className="truncate">{major != null ? majorLabel(data.majors[major]) : "Jurusanku"}</span>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Pilih jurusan" className="max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] gap-0 p-1">
        <MajorMenu data={data} value={major} onChange={(next) => { setMajor(next); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}

type Hit = { key: string; group: string; label: string; meta?: string; icon: typeof MapPinIcon; run: () => void }

function JumpPalette({ data, open, onOpenChange }: { data: Dataset; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState("")
  const [, setMajor] = useMajor()

  const index = useMemo(() => {
    const regencies = new Map<string, string>()
    for (const r of data.rows) if (r.regency) regencies.set(r.regency, r.province)
    return {
      provinces: Object.entries(data.provinces).filter(([id]) => id !== "X"),
      regencies: [...regencies.entries()],
      titles: [...new Set(data.rows.map((r) => r.title))],
    }
  }, [data])

  const hits = useMemo<Hit[]>(() => {
    const n = normalize(q.trim())
    if (!n) return []
    const m = (s: string) => normalize(s).includes(n)
    const take = <T,>(xs: T[], f: (x: T) => boolean, k: number) => xs.filter(f).slice(0, k)
    return [
      ...take(index.provinces, ([, name]) => m(name), 4).map(([id, name]) => ({
        key: `p${id}`, group: "Provinsi", label: name, icon: MapIcon, run: () => go(provincePath(data, id)),
      })),
      ...take(index.regencies, ([reg]) => m(reg), 5).map(([reg, prov]) => ({
        key: `r${reg}`, group: "Kab/kota", label: reg, meta: provinceName(data, prov), icon: MapPinIcon, run: () => go(regencyPath(data, prov, reg)),
      })),
      ...take(index.titles, (t) => m(t), 5).map((t) => ({
        key: `t${t}`, group: "Jabatan", label: titleCase(t), icon: BriefcaseIcon, run: () => go("/cari", { q: t }),
      })),
      ...take(data.agencies, (a) => m(a) || m(agencyShort(a)), 3).map((a) => ({
        key: `a${a}`, group: "Instansi", label: agencyShort(a), meta: a !== agencyShort(a) ? a : undefined, icon: Building2Icon, run: () => go(agencyPath(a)),
      })),
      ...take(data.majors.map((s, i) => [s, i] as const), ([s]) => m(s), 5).map(([s, i]) => ({
        key: `m${i}`, group: "Jurusan", label: majorLabel(s), icon: GraduationCapIcon, run: () => { setMajor(i); go("/jurusan") },
      })),
    ]
  }, [q, index, data, setMajor])

  const groups = [...new Set(hits.map((h) => h.group))]

  return (
    <CommandDialog
      // On a phone the palette sits near the top, so the keyboard doesn't cover the results.
      className="animate-none! max-md:top-[calc(env(safe-area-inset-top)+1rem)]"
      overlayClassName="animate-none!" open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ("") }} title="Lompat ke" description="Cari provinsi, kab/kota, jabatan, instansi atau jurusan">
      <Command query={q} onQueryChange={setQ} filter={false}>
        <CommandInput className="text-base md:text-sm" placeholder="Provinsi, kab/kota, jabatan, jurusan…" />
        <CommandList>
          {q.trim() && hits.length === 0 && <CommandEmpty>Tidak ditemukan</CommandEmpty>}
          {groups.map((g) => (
            <CommandGroup key={g} heading={g}>
              {hits.filter((h) => h.group === g).map((h) => (
                <CommandItem key={h.key} value={h.key} onSelect={() => { h.run(); onOpenChange(false); setQ("") }}>
                  <h.icon className="text-muted-foreground" />
                  <span className="truncate">{h.label}</span>
                  {h.meta && <span className="flex-1 truncate pl-3 text-right text-xs text-muted-foreground">{h.meta}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

export function AppShell({ data, children }: { data: Dataset | null; children: ReactNode }) {
  const route = useRoute()
  const current = activeNav(route.path)
  const [jump, setJump] = useState(false)
  const { saved } = useSaved()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setJump((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])


  return (
    <div className="min-h-svh bg-[radial-gradient(120%_60%_at_50%_0%,var(--app-glow)_0%,var(--background)_60%)] pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <a href="/" className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50" aria-label="Formasi CASN 2026, beranda">
            <Mark className="size-6" />
            <span className="hidden text-sm font-semibold sm:inline">Formasi CASN</span>
          </a>
          <span className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden />
            Tutup {daysLeft()} hari lagi
          </span>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            {data && <MajorChip data={data} />}
            <Button variant="outline" size="sm" onClick={() => setJump(true)} aria-label="Lompat ke">
              <SearchIcon data-icon="inline-start" />
              <span className="hidden md:inline">Lompat</span>
              <Kbd className="hidden md:inline-flex">⌘K</Kbd>
            </Button>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-6xl px-4 md:block" aria-label="Fitur">
          <div className="flex h-10 items-stretch gap-2">
            {NAV.map((n) => (
              <a
                key={n.path}
                href={n.path}
                aria-current={current === n.path ? "page" : undefined}
                className="relative flex items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground outline-none after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100 [&_svg]:size-4"
              >
                <n.icon aria-hidden />
                {n.label}
                {n.path === "/incaran" && saved.length > 0 && <span className="text-xs text-muted-foreground tabular-nums">{saved.length}</span>}
              </a>
            ))}
          </div>
        </nav>
      </header>

      <main>{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Fitur">
        <div className="grid grid-cols-5">
          {NAV.filter((n) => n.mobile).map((n) => {
            const active = current === n.path
            return (
              <a
                key={n.path}
                href={n.path}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[11px] outline-none select-none [-webkit-tap-highlight-color:transparent]", active ? "text-foreground" : "text-muted-foreground")}
              >
                <n.icon className={cn("size-5", active && "text-primary")} />
                {n.label}
                {n.path === "/incaran" && saved.length > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-2 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground tabular-nums">{saved.length}</span>
                )}
              </a>
            )
          })}
        </div>
      </nav>
      {data && <JumpPalette data={data} open={jump} onOpenChange={setJump} />}
    </div>
  )
}
