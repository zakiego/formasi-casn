// Draws the 1200x630 share image for one page: the product mark, the page
// title, its seat count and the dot map of Indonesia with the page's provinces.
// Colors come from the :root tokens in src/index.css, so the card stays on the
// Kertas palette. Used by scripts/prerender.ts.
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { Resvg } from "@resvg/resvg-js"
import satori from "satori"

import { CENTROIDS, DOTS, H, px, py, W } from "../src/lib/geo.ts"

export type OgCard = {
  /** Small line above the title, e.g. the province a kab/kota sits in. */
  kicker?: string
  title: string
  /** The big number, already formatted ("1.234"), with the word after it. */
  stat?: { value: string; label: string; line?: string }
  /** Shown instead of the stat on pages without one. */
  line?: string
  /** Seats per province id, sized as bubbles on the map. */
  values: Map<string, number>
  /** Province id drawn in full color while the rest fade. */
  highlight?: string
}

const root = join(import.meta.dirname, "..")
const css = readFileSync(join(root, "src/index.css"), "utf8")
const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")))

function token(name: string): string {
  const m = rootBlock.match(new RegExp(`--${name}:\\s*oklch\\(([^)]+)\\)`))
  if (!m) throw new Error(`og: no --${name} in :root`)
  return oklchToHex(m[1])
}

// oklch(L C H) to sRGB hex, per the CSS Color 4 reference matrices.
function oklchToHex(value: string): string {
  const [l, c, h] = value.split("/")[0].trim().split(/\s+/).map(Number)
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
  const gamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
  return "#" + lin.map((x) => Math.round(Math.min(1, Math.max(0, gamma(x))) * 255).toString(16).padStart(2, "0")).join("")
}

const C = {
  bg: token("background"),
  fg: token("foreground"),
  muted: token("muted-foreground"),
  primary: token("primary"),
  dot: token("dot"),
  dim: token("chart-1"),
}

const font = (weight: number) => readFileSync(join(root, `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff`))
const fonts = [
  { name: "Inter", data: font(400), weight: 400 as const, style: "normal" as const },
  { name: "Inter", data: font(600), weight: 600 as const, style: "normal" as const },
  { name: "Inter", data: font(700), weight: 700 as const, style: "normal" as const },
]

const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`

const MARK = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="9" height="9" rx="2.5" fill="${C.dot}"/><rect x="13" y="2" width="9" height="9" rx="2.5" fill="${C.dot}"/><rect x="2" y="13" width="9" height="9" rx="2.5" fill="${C.dot}"/><rect x="13" y="13" width="9" height="9" rx="4.5" fill="${C.primary}"/></svg>`
)

const DOT_LAYER = DOTS.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2"/>`).join("")

function mapSvg(values: Map<string, number>, highlight?: string) {
  const ids = Object.keys(CENTROIDS)
  const max = Math.max(1, ...ids.map((id) => values.get(id) ?? 0))
  // A highlight with no centroid (Regional, Ditentukan instansi) fades every bubble.
  const fade = highlight != null
  const lit = highlight && CENTROIDS[highlight] ? highlight : undefined
  // Draw the highlighted province last so it sits on top of its neighbors.
  const order = lit ? [...ids.filter((id) => id !== lit), lit] : ids
  const bubbles = order
    .map((id) => {
      const v = values.get(id) ?? 0
      if (!v && id !== lit) return ""
      const [lon, lat] = CENTROIDS[id]
      const r = 6 + Math.sqrt(v / max) * 26
      const fill = fade && id !== lit ? C.dim : C.primary
      const ring = id === lit ? ` stroke="${C.bg}" stroke-width="4"` : ""
      return `<circle cx="${px(lon).toFixed(1)}" cy="${py(lat).toFixed(1)}" r="${(id === lit ? Math.max(r, 20) : r).toFixed(1)}" fill="${fill}" fill-opacity="0.88"${ring}/>`
    })
    .join("")
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${W + 40} ${H + 40}"><g fill="${C.dot}" fill-opacity="0.7">${DOT_LAYER}</g>${bubbles}</svg>`)
}

type Node = { type: string; props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown } }
const h = (type: string, style: Record<string, unknown>, children?: unknown, props: Record<string, unknown> = {}): Node => ({
  type,
  props: { ...props, style: { display: "flex", ...style }, children },
})

const titleSize = (t: string) => (t.length <= 24 ? 76 : t.length <= 34 ? 68 : 60)

export async function renderOg(card: OgCard): Promise<Buffer> {
  const mapW = 640
  const mapH = Math.round((mapW * (H + 40)) / (W + 40))

  const bottomLeft = card.stat
    ? h("div", { flexDirection: "column" }, [
        h("div", { alignItems: "baseline", gap: 16 }, [
          h("div", { fontSize: 104, fontWeight: 700, color: C.primary, letterSpacing: -4, lineHeight: 1 }, card.stat.value),
          h("div", { fontSize: 40, fontWeight: 600, color: C.fg }, card.stat.label),
        ]),
        card.stat.line ? h("div", { fontSize: 32, color: C.muted, marginTop: 16 }, card.stat.line) : null,
      ])
    : h("div", { display: "block", fontSize: 34, color: C.muted, lineHeight: 1.35, lineClamp: 3 }, card.line ?? "")

  const tree = h(
    "div",
    { width: 1200, height: 630, backgroundColor: C.bg, fontFamily: "Inter", color: C.fg, position: "relative" },
    [
      h("img", { position: "absolute", right: 40, bottom: 36, width: mapW, height: mapH }, undefined, { src: mapSvg(card.values, card.highlight), width: mapW, height: mapH }),
      h("div", { position: "absolute", top: 56, left: 64, right: 64, bottom: 56, flexDirection: "column" }, [
      h("div", { justifyContent: "space-between", alignItems: "center" }, [
        h("div", { alignItems: "center", gap: 16 }, [
          h("img", { width: 44, height: 44 }, undefined, { src: MARK, width: 44, height: 44 }),
          h("div", { fontSize: 32, fontWeight: 600 }, "Formasi CASN 2026"),
        ]),
        h("div", { fontSize: 28, color: C.muted }, "casn.zakiego.com"),
      ]),
      h("div", { flexDirection: "column", marginTop: 52, maxWidth: 1072 }, [
        card.kicker ? h("div", { display: "block", fontSize: 32, color: C.muted, marginBottom: 10, lineClamp: 1 }, card.kicker) : null,
        h("div", { display: "block", fontSize: titleSize(card.title), fontWeight: 700, letterSpacing: -2, lineHeight: 1.08, lineClamp: 2 }, card.title),
      ]),
      h("div", { flexGrow: 1 }),
      h("div", { maxWidth: 520 }, [bottomLeft]),
      ]),
    ]
  )

  const svg = await satori(tree as never, { width: 1200, height: 630, fonts })
  return new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng()
}
