import { useEffect, useRef, useState } from "react"

export type Node = { key: string; label: string; value: number; hue: number }
export type Rect = Node & { x: number; y: number; w: number; h: number }

/** Squarified treemap (Bruls et al.) in a w x h box. */
export function squarify(nodes: Node[], w: number, h: number): Rect[] {
  const total = nodes.reduce((s, n) => s + n.value, 0)
  if (!total || !w || !h) return []
  const scale = (w * h) / total
  const items = nodes.map((n) => ({ ...n, area: n.value * scale })).sort((a, b) => b.area - a.area)
  const out: Rect[] = []
  let x = 0
  let y = 0
  let cw = w
  let ch = h
  const worst = (row: number[], side: number) => {
    const s = row.reduce((a, b) => a + b, 0)
    const mx = Math.max(...row)
    const mn = Math.min(...row)
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn))
  }
  let i = 0
  while (i < items.length) {
    const side = Math.min(cw, ch)
    const row = [items[i]]
    i++
    while (i < items.length && worst([...row, items[i]].map((r) => r.area), side) <= worst(row.map((r) => r.area), side)) {
      row.push(items[i])
      i++
    }
    const s = row.reduce((a, r) => a + r.area, 0)
    if (cw >= ch) {
      const rw = s / ch
      let yy = y
      for (const r of row) {
        const rh = r.area / rw
        out.push({ ...r, x, y: yy, w: rw, h: rh })
        yy += rh
      }
      x += rw
      cw -= rw
    } else {
      const rh = s / cw
      let xx = x
      for (const r of row) {
        const rw = r.area / rh
        out.push({ ...r, x: xx, y, w: rw, h: rh })
        xx += rw
      }
      y += rh
      ch -= rh
    }
  }
  return out
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

