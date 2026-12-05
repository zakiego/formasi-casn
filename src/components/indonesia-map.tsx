import { useMemo, useState } from "react"

import { CENTROIDS, formatNumber, provinceName, type Dataset } from "@/lib/formasi"
import { cn } from "@/lib/utils"

const W = 960
const H = 360
const LON0 = 94
const LON1 = 142
const LAT0 = 7
const LAT1 = -11
const px = (lon: number) => ((lon - LON0) / (LON1 - LON0)) * W
const py = (lat: number) => ((LAT0 - lat) / (LAT0 - LAT1)) * H

// Extra land anchors so the dot field reads as the archipelago.
const ANCHORS: [number, number][] = [
  [95.5, 5.3], [97.8, 3.3], [99.8, 0.6], [101.2, -1.8], [103.4, -4.2], [104.6, -4.6],
  [108.8, -7.2], [111.4, -7.6], [113.8, -7.9], [114.3, -8.1],
  [112, 0.8], [114, 1.5], [115.3, -0.8], [117.5, 1.8], [110.2, -2.0], [111.8, -2.6],
  [120.5, -1.0], [123.5, 0.9], [121.5, -2.8], [120.3, -5.3], [122.8, -5.0],
  [116.2, -8.5], [118.5, -8.6], [120, -8.7], [122.5, -8.6], [124.5, -9.2],
  [128.4, -3.3], [130.4, -3.2], [127.6, 1.6], [128.1, -0.5], [126.5, -3.4],
  [134.3, -0.9], [135.5, -2.5], [137.6, -1.8], [138.4, -3.0], [140.6, -4.0], [140.8, -6.5], [138.2, -6.0], [134.4, -3.5], [132.5, -2.5],
]

const DOTS = (() => {
  const land = [...Object.values(CENTROIDS), ...ANCHORS]
  const out: [number, number][] = []
  for (let lon = LON0; lon <= LON1; lon += 0.5)
    for (let lat = LAT0; lat >= LAT1; lat -= 0.5)
      if (land.some(([x, y]) => (x - lon) ** 2 + (y - lat) ** 2 < 1.35 ** 2)) out.push([px(lon), py(lat)])
  return out
})()

export function IndonesiaMap({
  data,
  values,
  selected,
  onSelect,
  labels = true,
  className,
}: {
  data: Dataset
  values: Map<string, number>
  selected?: string | null
  onSelect?: (id: string) => void
  labels?: boolean
  className?: string
}) {
  const [hover, setHover] = useState<string | null>(null)
  const max = useMemo(() => Math.max(1, ...Object.keys(CENTROIDS).map((id) => values.get(id) ?? 0)), [values])
  const focus = hover ?? selected ?? null

  const labelled = useMemo(() => {
    const placed: [number, number][] = []
    const out = new Set<string>()
    for (const id of Object.keys(CENTROIDS).sort((a, b) => (values.get(b) ?? 0) - (values.get(a) ?? 0)).slice(0, 12)) {
      const [lon, lat] = CENTROIDS[id]
      const p: [number, number] = [px(lon), py(lat)]
      if (placed.every(([x, y]) => Math.abs(x - p[0]) > 110 || Math.abs(y - p[1]) > 26)) {
        placed.push(p)
        out.add(id)
      }
      if (out.size >= 7) break
    }
    return out
  }, [values])

  return (
    <div className={cn("relative", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-manipulation select-none" role={onSelect ? "group" : "img"} aria-label="Peta kursi per provinsi">
        <g className="fill-dot/60">
          {DOTS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6} />
          ))}
        </g>
        {Object.entries(CENTROIDS).map(([id, [lon, lat]]) => {
          const v = values.get(id) ?? 0
          const r = v ? 5 + Math.sqrt(v / max) * 22 : 2.5
          const active = focus === id
          const dim = selected && selected !== id
          const cx = px(lon)
          const cy = py(lat)
          return (
            <g
              key={id}
              className={cn("group/bubble outline-none", onSelect && "cursor-pointer")}
              role={onSelect ? "button" : undefined}
              tabIndex={onSelect ? 0 : -1}
              aria-hidden={!onSelect}
              aria-label={`${provinceName(data, id)}, ${formatNumber(v)} kursi`}
              onClick={() => onSelect?.(id)}
              onKeyDown={(e) => {
                if (onSelect && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault()
                  onSelect(id)
                }
              }}
              onPointerEnter={() => setHover(id)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(id)}
              onBlur={() => setHover(null)}
            >
              <circle cx={cx} cy={cy} r={r + 10} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                className={cn(
                  "stroke-foreground stroke-0 transition-[r] duration-250 ease-[cubic-bezier(.23,1,.32,1)] group-focus-visible/bubble:stroke-[3px] motion-reduce:transition-none",
                  active ? "fill-chart-5" : "fill-primary",
                  dim ? "opacity-25" : "opacity-85"
                )}
              />
              {labels && (labelled.has(id) || active) && v > 0 && (
                <text x={cx} y={cy - r - 6} textAnchor="middle" className={cn("pointer-events-none fill-foreground text-[11px] font-medium max-sm:hidden", dim && !active && "opacity-30")}>
                  {provinceName(data, id).replace("Kepulauan ", "Kep. ")}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {focus && onSelect && (
        <div className="pointer-events-none absolute top-2 left-2 rounded-lg border bg-popover/90 px-3 py-2 shadow-lg backdrop-blur-md">
          <div className="text-sm font-medium">{provinceName(data, focus)}</div>
          <div className="text-xs text-muted-foreground tabular-nums">{formatNumber(values.get(focus) ?? 0)} kursi</div>
        </div>
      )}
    </div>
  )
}
