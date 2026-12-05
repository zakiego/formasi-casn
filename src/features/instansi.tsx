import { useMemo, useState } from "react"
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"

import { openFormasi, useIsDesktop } from "@/components/formasi-detail"
import { AgencyLogo, FormasiList, PageTitle } from "@/components/shell"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { closeParam, go, href, openParam } from "@/lib/router"
import { squarify, useSize, type Node, type Rect } from "@/lib/treemap"
import { agencyPath, agencyShort, formatNumber, hueOf, titleCase, type Dataset } from "@/lib/formasi"
import { MineSwitch, sum, useScopedRows } from "./common"

const shortTitle = (t: string) => titleCase(t.includes(" - ") ? t.split(" - ").slice(1).join(" - ") : t)

export function InstansiFeature({ data, agency, title }: { data: Dataset; agency: string | null; title: string | null }) {
  const desktop = useIsDesktop()
  const rows = useScopedRows(data)
  const [origin, setOrigin] = useState("50% 50%")
  const [boxRef, box] = useSize<HTMLDivElement>()

  const level = useMemo(() => (agency ? rows.filter((r) => r.agency === agency) : rows), [rows, agency])
  const nodes = useMemo<Node[]>(() => {
    const m = new Map<string, number>()
    for (const r of level) {
      const k = agency ? r.title : r.agency
      m.set(k, (m.get(k) ?? 0) + r.seats)
    }
    const list = [...m.entries()].sort((a, b) => b[1] - a[1])
    const head = list.slice(0, agency ? 24 : 22)
    const rest = list.slice(head.length).reduce((s, [, v]) => s + v, 0)
    const base = agency ? hueOf(agency) : 0
    const out = head.map(([k, v], i) => ({ key: k, label: agency ? shortTitle(k) : agencyShort(k), value: v, hue: agency ? (base + i * 13) % 360 : hueOf(k) }))
    if (rest > 0) out.push({ key: "__rest", label: `${list.length - head.length} lainnya`, value: rest, hue: 0 })
    return out
  }, [level, agency])

  const rects = useMemo(() => squarify(nodes, box.w, box.h), [nodes, box])
  const titleRows = useMemo(() => (title ? level.filter((r) => r.title === title).sort((a, b) => b.seats - a.seats) : []), [level, title])

  const pick = (r: Rect) => {
    if (r.key === "__rest") return
    setOrigin(`${r.x + r.w / 2}px ${r.y + r.h / 2}px`)
    if (!agency) go(agencyPath(r.key))
    else openParam("t", r.key)
  }
  const closeTitle = () => closeParam("t")
  const list = title && <FormasiList key={title} data={data} rows={titleRows} onOpen={openFormasi} pageSize={12} />

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            {agency ? <BreadcrumbLink href={href("/instansi")} onClick={() => setOrigin("50% 50%")}>Semua instansi</BreadcrumbLink> : <BreadcrumbPage>Semua instansi</BreadcrumbPage>}
          </BreadcrumbItem>
          {agency && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{agencyShort(agency)}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <PageTitle sub={agency && agency !== agencyShort(agency) ? agency : undefined}>
          <span className="tabular-nums">{formatNumber(sum(level))}</span> kursi
        </PageTitle>
        <MineSwitch data={data} />
      </div>

      <div ref={boxRef} className="relative h-[62svh] min-h-[420px] w-full overflow-hidden rounded-2xl">
        <div key={agency ?? "root"} className="absolute inset-0 animate-in duration-250 ease-[cubic-bezier(.23,1,.32,1)] fade-in-0 zoom-in-90 motion-reduce:zoom-in-100" style={{ transformOrigin: origin }}>
          {rects.map((r) => {
            const big = r.w > 140 && r.h > 130
            const tiny = r.w < 44 || r.h < 28
            const rest = r.key === "__rest"
            return (
              <ButtonPrimitive
                key={r.key}
                onClick={() => pick(r)}
                disabled={rest}
                aria-label={`${r.label}, ${formatNumber(r.value)} kursi`}
                className="group/tile absolute p-[2px] text-left outline-none focus-visible:[&>span]:ring-2 focus-visible:[&>span]:ring-foreground"
                style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
              >
                <span
                  className="flex h-full w-full flex-col justify-between overflow-hidden rounded-xl p-2.5 transition-transform duration-150 ease-[cubic-bezier(.23,1,.32,1)] group-active/tile:scale-[0.98] md:p-3"
                  style={{ background: rest ? "oklch(0.93 0.008 85)" : `oklch(0.9 0.055 ${r.hue})`, color: rest ? "oklch(0.45 0.02 60)" : `oklch(0.32 0.08 ${r.hue})` }}
                >
                  {big && !agency && <AgencyLogo agency={r.key} size="lg" className="mb-2" />}
                  {!tiny && (
                    <span className={big ? "line-clamp-3 text-sm leading-tight font-semibold [overflow-wrap:anywhere] md:text-base" : "line-clamp-2 text-[11px] leading-tight font-semibold [overflow-wrap:anywhere]"}>{r.label}</span>
                  )}
                  {!tiny && <span className={big ? "font-heading text-3xl font-semibold tracking-tight tabular-nums md:text-5xl" : "text-xs tabular-nums opacity-80"}>{formatNumber(r.value)}</span>}
                </span>
              </ButtonPrimitive>
            )
          })}
          {rects.length === 0 && box.w > 0 && <div className="flex h-full items-center justify-center rounded-2xl border border-dashed text-muted-foreground">Belum ada formasi</div>}
        </div>
      </div>

      {desktop ? (
        <Sheet open={title != null} onOpenChange={(o) => !o && closeTitle()}>
          <SheetContent initialFocus="content" className="w-[460px] gap-0 outline-none sm:max-w-[460px]">
            <SheetHeader className="pr-12">
              <SheetTitle>{title && titleCase(title)}</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">{list}</div>
          </SheetContent>
        </Sheet>
      ) : (
        // The pointer driver, like the formation panel: see FormasiDetail for the iOS reason.
        <Drawer driver="pointer" open={title != null} onOpenChange={(o) => !o && closeTitle()}>
          <DrawerContent initialFocus="content">
            <div aria-hidden className="mx-auto mt-2 h-1 w-12 shrink-0 rounded-full bg-muted-foreground/30" />
            <DrawerHeader className="pb-3 text-left group-data-[swipe-axis=y]/drawer-popup:text-left">
              <DrawerTitle>{title && titleCase(title)}</DrawerTitle>
            </DrawerHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{list}</div>
          </DrawerContent>
        </Drawer>
      )}
    </div>
  )
}
