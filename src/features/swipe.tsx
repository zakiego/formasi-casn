import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react"
import { BookmarkIcon, MapPinIcon, RotateCcwIcon, XIcon } from "lucide-react"

import { openFormasi } from "@/components/formasi-detail"
import { AgencyLogo, PageTitle } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { toast } from "@/components/ui/toast"
import { go, href } from "@/lib/router"
import { useSaved } from "@/lib/store"
import { agencyShort, formatAge, formatNumber, formatPay, hueOf, majorLabel, placeLabel, titleCase, type Dataset, type Formasi } from "@/lib/formasi"
import { MineSwitch, useScopedRows } from "./common"

const DECK = 150
const EASE = "cubic-bezier(.32,.72,0,1)"

function Card({ data, row }: { data: Dataset; row: Formasi }) {
  const hue = hueOf(row.agency)
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-4xl bg-[#fbf8f2] text-[#1d1a16] shadow-[0_18px_40px_-18px_rgb(60_40_10/0.3)] ring-1 ring-black/10">
      <div className="flex items-center justify-between px-5 pt-5 pb-4" style={{ background: `oklch(0.92 0.06 ${hue})` }}>
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold" style={{ color: `oklch(0.32 0.1 ${hue})` }}>
          <AgencyLogo agency={row.agency} className="after:border-black/10" />
          <span className="truncate">{agencyShort(row.agency)}</span>
        </span>
        {row.type !== "UMUM" && <span className="text-xs font-medium text-black/60">{titleCase(row.type)}</span>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-5 md:gap-4">
        <h2 className="line-clamp-3 shrink-0 font-heading text-2xl leading-tight font-semibold tracking-tight text-balance">{titleCase(row.title)}</h2>
        <p className="flex items-start gap-1.5 text-sm text-black/55">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" />
          <span className="line-clamp-2">{placeLabel(data, row)}</span>
        </p>
        <ul className="flex min-h-6 flex-wrap gap-1.5 overflow-hidden">
          {row.majors.slice(0, 4).map((m) => (
            <li key={m} className="max-w-full truncate rounded-full bg-black/[0.05] px-2.5 py-1 text-xs text-black/65">
              {majorLabel(data.majors[m])}
            </li>
          ))}
          {row.majors.length > 4 && <li className="px-1 py-1 text-xs text-black/60">+{row.majors.length - 4}</li>}
        </ul>
        <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-black/5 pt-4">
          <div>
            <dt className="text-xs text-black/60">Kursi</dt>
            <dd className="font-heading text-2xl font-semibold tabular-nums">{formatNumber(row.seats)}</dd>
          </div>
          <div>
            <dt className="text-xs text-black/60">Gaji</dt>
            <dd className="text-sm font-medium tabular-nums">{formatPay(row.payMin, row.payMax).replace("Rp", "")}</dd>
          </div>
          <div>
            <dt className="text-xs text-black/60">Usia</dt>
            <dd className="text-sm font-medium tabular-nums">{formatAge(row.ageMin, row.ageMax)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

export function SwipeFeature({ data }: { data: Dataset }) {
  const rows = useScopedRows(data)
  const { saved, add } = useSaved()
  const savedAtStart = useRef(new Set(saved))
  const deck = useMemo(() => rows.filter((r) => !savedAtStart.current.has(r.id)).sort((a, b) => b.seats - a.seats).slice(0, DECK), [rows])
  const [idx, setIdx] = useState(0)
  const cardRef = useRef<HTMLDivElement>(null)
  const keepRef = useRef<HTMLSpanElement>(null)
  const skipRef = useRef<HTMLSpanElement>(null)
  const drag = useRef<{ x: number; dx: number; id: number; samples: [number, number][] } | null>(null)
  const busy = useRef(false)
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

  useEffect(() => setIdx(0), [deck])

  const setStamp = (dx: number) => {
    if (keepRef.current) keepRef.current.style.opacity = String(Math.max(0, Math.min(1, dx / 110)))
    if (skipRef.current) skipRef.current.style.opacity = String(Math.max(0, Math.min(1, -dx / 110)))
  }

  const fly = (dir: 1 | -1) => {
    const el = cardRef.current
    const row = deck[idx]
    if (!el || !row || busy.current) return
    busy.current = true
    setStamp(dir * 110)
    if (reduced()) {
      el.style.transition = "opacity 150ms ease-out"
    } else {
      el.style.transition = `transform 260ms ${EASE}, opacity 260ms ease-out`
      el.style.transform = `translateX(${dir * (window.innerWidth * 0.7 + 200)}px) rotate(${dir * 18}deg)`
    }
    el.style.opacity = "0"
    setTimeout(() => {
      if (dir === 1) {
        add(row.id)
        toast("Disimpan ke incaran", { action: { label: "Lihat", onAction: () => go("/incaran") } })
      }
      setIdx((i) => i + 1)
      busy.current = false
    }, 240)
  }

  useEffect(() => {
    const el = cardRef.current
    if (!el) return
    // The promoted card rises from its stacked position into place.
    el.style.transition = reduced() ? "none" : `transform 300ms ${EASE}`
    el.style.transform = ""
    el.style.opacity = ""
    setStamp(0)
  }, [idx])

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (busy.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, dx: 0, id: e.pointerId, samples: [[performance.now(), e.clientX]] }
    e.currentTarget.style.transition = "none"
  }
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.dx = e.clientX - d.x
    const now = performance.now()
    d.samples.push([now, e.clientX])
    while (d.samples.length > 2 && now - d.samples[0][0] > 100) d.samples.shift()
    e.currentTarget.style.transform = `translateX(${d.dx}px) rotate(${d.dx / 18}deg)`
    setStamp(d.dx)
  }
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    // Velocity from the last ~100ms of samples, so a quick flick after a slow drag still counts.
    const [t0, x0] = d.samples[0]
    const v = (e.clientX - x0) / Math.max(1, performance.now() - t0)
    if (Math.abs(d.dx) < 6) {
      e.currentTarget.style.transform = ""
      openFormasi(deck[idx])
      return
    }
    if (Math.abs(d.dx) > 110 || (Math.abs(v) > 0.3 && Math.abs(d.dx) > 30)) return fly(d.dx > 0 ? 1 : -1)
    e.currentTarget.style.transition = reduced() ? "none" : `transform 300ms ${EASE}`
    e.currentTarget.style.transform = ""
    setStamp(0)
  }

  const cancel = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = null
    e.currentTarget.style.transition = reduced() ? "none" : `transform 300ms ${EASE}`
    e.currentTarget.style.transform = ""
    setStamp(0)
  }

  const left = deck.length - idx

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-4 md:gap-6 md:py-8">
      <div className="flex w-full flex-col gap-2 md:gap-3">
        <PageTitle sub={`${formatNumber(Math.max(0, left))} kartu lagi`}>Geser</PageTitle>
        <MineSwitch data={data} />
      </div>

      {/* Capped by the screen height, so the buttons stay above the bottom bar on short phones. */}
      <div className="relative aspect-[3/4] max-h-[max(19rem,calc(100svh-22.5rem))] w-full max-w-[360px] md:max-h-[max(24rem,calc(100svh-20rem))]">
        {left <= 0 ? (
          <Empty className="h-full rounded-4xl border-2">
            <EmptyHeader>
              <EmptyTitle className="text-lg">Kartu habis</EmptyTitle>
            </EmptyHeader>
            <EmptyContent className="flex-row justify-center">
              <Button variant="outline" onClick={() => setIdx(0)}>
                <RotateCcwIcon data-icon="inline-start" />
                Ulangi
              </Button>
              <Button render={<a href={href("/incaran")} />}>Lihat incaran</Button>
            </EmptyContent>
          </Empty>
        ) : (
          deck
            .slice(idx, idx + 3)
            .reverse()
            .map((row, k, arr) => {
              const depth = arr.length - 1 - k
              const isTop = depth === 0
              return (
                <div
                  key={row.key}
                  ref={isTop ? cardRef : undefined}
                  onPointerDown={isTop ? down : undefined}
                  onPointerMove={isTop ? move : undefined}
                  onPointerUp={isTop ? up : undefined}
                  onPointerCancel={isTop ? cancel : undefined}
                  aria-hidden={!isTop}
                  className="absolute inset-0 touch-pan-y select-none motion-reduce:!transition-none"
                  style={{ transform: isTop ? undefined : `translateY(${depth * 14}px) scale(${1 - depth * 0.05})`, transition: `transform 300ms ${EASE}`, cursor: isTop ? "grab" : undefined }}
                >
                  <Card data={data} row={row} />
                  {isTop && (
                    <>
                      <span className="pointer-events-none absolute top-8 left-6 -rotate-12 rounded-lg border-[3px] border-success px-3 py-1 text-lg font-black tracking-wider text-success opacity-0" ref={keepRef}>
                        SIMPAN
                      </span>
                      <span className="pointer-events-none absolute top-8 right-6 rotate-12 rounded-lg border-[3px] border-destructive px-3 py-1 text-lg font-black tracking-wider text-destructive opacity-0" ref={skipRef}>
                        LEWATI
                      </span>
                    </>
                  )}
                </div>
              )
            })
        )}
      </div>

      {left > 0 && (
        <div className="flex items-center gap-6">
          <Button variant="outline" size="icon-lg" className="size-14 rounded-full" aria-label="Lewati" onClick={() => fly(-1)}>
            <XIcon className="size-6 text-destructive" />
          </Button>
          <Button size="icon-lg" className="size-16 rounded-full shadow-lg" aria-label="Simpan" onClick={() => fly(1)}>
            <BookmarkIcon className="size-6" />
          </Button>
          <Button variant="outline" size="icon-lg" className="size-14 rounded-full" aria-label="Buka detail" onClick={() => openFormasi(deck[idx])}>
            <span className="text-xs font-medium">Detail</span>
          </Button>
        </div>
      )}
    </div>
  )
}
