import { useState, type ReactNode } from "react"
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"
import { BookmarkIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { useSaved } from "@/lib/store"
import { agencyLogo, agencyShort, formatNumber, formatPay, placeLabel, titleCase, type Dataset, type Formasi } from "@/lib/formasi"
import { cn } from "@/lib/utils"

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="2" y="2" width="9" height="9" rx="2.5" className="fill-foreground/20" />
      <rect x="13" y="2" width="9" height="9" rx="2.5" className="fill-foreground/20" />
      <rect x="2" y="13" width="9" height="9" rx="2.5" className="fill-foreground/20" />
      <rect x="13" y="13" width="9" height="9" rx="4.5" className="fill-primary" />
    </svg>
  )
}

export function AgencyLogo({ agency, size = "md", className }: { agency: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const src = agencyLogo(agency)
  const short = agencyShort(agency)
  return (
    <Avatar
      className={cn(
        "rounded-lg bg-white p-1 after:rounded-lg",
        size === "sm" && "size-6 p-0.5",
        size === "md" && "size-10",
        size === "lg" && "size-12",
        className
      )}
    >
      {src && <AvatarImage src={src} alt={short} className="rounded-none object-contain" />}
      <AvatarFallback delay={src ? 800 : 0} className="rounded-md bg-muted text-[10px] font-semibold">{short.slice(0, 3)}</AvatarFallback>
    </Avatar>
  )
}

export function FormasiRow({
  data,
  row,
  onOpen,
  highlight,
  snippet,
  showUnit,
}: {
  data: Dataset
  row: Formasi
  onOpen: (row: Formasi) => void
  highlight?: (text: string) => ReactNode
  /** An extra line under the place, e.g. where a search matched outside the title. */
  snippet?: (row: Formasi) => ReactNode
  showUnit?: boolean
}) {
  const { has } = useSaved()
  const hl = highlight ?? ((t: string) => t)
  const place = placeLabel(data, row)
  const extra = snippet?.(row)
  return (
    <Item
      variant="outline"
      className="min-w-0 cursor-pointer flex-nowrap items-start gap-3 bg-card px-3 py-3 hover:bg-accent/70 active:bg-accent"
      render={<ButtonPrimitive onClick={() => onOpen(row)} />}
    >
      <ItemMedia>
        <AgencyLogo agency={row.agency} />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-1 text-left">
        <ItemTitle className="w-full items-start justify-between gap-2">
          <span className="line-clamp-2 min-w-0 leading-snug break-words">{hl(titleCase(row.title))}</span>
          {has(row.id) && <BookmarkIcon className="mt-0.5 size-3.5 shrink-0 fill-primary text-primary" aria-label="Disimpan" />}
        </ItemTitle>
        <ItemDescription className="line-clamp-1! break-words">
          {hl(agencyShort(row.agency))} · {hl(showUnit ? row.location : place)}
        </ItemDescription>
        {extra && <p className="line-clamp-2 text-xs leading-relaxed break-words text-muted-foreground">{extra}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>
            <span className="text-sm font-semibold text-foreground">{formatNumber(row.seats)}</span> kursi
          </span>
          <span>{formatPay(row.payMin, row.payMax)}</span>
          {row.type !== "UMUM" && <Badge variant="secondary">{titleCase(row.type)}</Badge>}
        </div>
      </ItemContent>
    </Item>
  )
}

export function FormasiList({
  data,
  rows,
  onOpen,
  pageSize = 20,
  highlight,
  snippet,
  empty,
  showUnit,
}: {
  data: Dataset
  rows: Formasi[]
  onOpen: (row: Formasi) => void
  pageSize?: number
  highlight?: (text: string) => ReactNode
  snippet?: (row: Formasi) => ReactNode
  empty?: ReactNode
  showUnit?: boolean
}) {
  const [limit, setLimit] = useState(pageSize)
  if (rows.length === 0) return <>{empty}</>
  return (
    <div className="flex flex-col gap-3">
      <ItemGroup className="gap-2">
        {rows.slice(0, limit).map((r) => (
          <FormasiRow key={r.key} data={data} row={r} onOpen={onOpen} highlight={highlight} snippet={snippet} showUnit={showUnit} />
        ))}
      </ItemGroup>
      {limit < rows.length && (
        <Button variant="outline" className="self-center" onClick={() => setLimit((l) => l + pageSize * 2)}>
          Tampilkan lagi ({formatNumber(rows.length - limit)})
        </Button>
      )}
    </div>
  )
}

export function ListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-start gap-4 rounded-lg border p-4">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-10" />
        </div>
      ))}
    </div>
  )
}

export function Hl({ children }: { children: ReactNode }) {
  return <mark className="rounded-sm bg-primary/30 px-0.5 text-inherit">{children}</mark>
}

export function PageTitle({ children, sub, className }: { children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <h1 className="font-heading text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance md:text-5xl">{children}</h1>
      {sub && <p className="text-sm text-muted-foreground tabular-nums">{sub}</p>}
    </div>
  )
}

/** Ranked bar row, used for provinces, kab/kota, instansi and jabatan. */
export function BarRow({
  label,
  value,
  max,
  meta,
  href,
  active,
  rank,
}: {
  label: string
  value: number
  max: number
  meta?: string
  href: string
  active?: boolean
  rank?: number
}) {
  return (
    <ButtonPrimitive
      render={<a href={href} aria-current={active ? "page" : undefined} />}
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3 gap-y-1.5 rounded-lg px-3 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/50 active:bg-accent",
        active && "bg-accent"
      )}
    >
      <span className="flex min-w-0 items-baseline gap-2 text-sm">
        {rank != null && <span className="w-5 shrink-0 text-xs text-muted-foreground tabular-nums">{rank}</span>}
        <span className={cn("truncate", active && "font-semibold")}>{label}</span>
      </span>
      <span className="text-right text-sm font-medium tabular-nums">{formatNumber(value)}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary/80" style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
      </span>
      <span className="truncate text-right text-xs text-muted-foreground tabular-nums">{meta}</span>
    </ButtonPrimitive>
  )
}
