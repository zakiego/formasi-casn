// Writes one HTML file per page into the built assets with its own title, description,
// canonical and share tags, plus a hidden summary and links for crawlers, and
// one share image per page into og/ there. Runs after `vite build`, through tsx.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { decodeDataset, LEVEL_ORDER, levelLabel, levelPath } from "../src/lib/formasi.ts"
import {
  agencyListMeta,
  agencyMeta,
  bareTitle,
  educationMeta,
  levelMeta,
  gajiMeta,
  homeMeta,
  jurusanMeta,
  mapMeta,
  ogImagePath,
  onboardingMeta,
  ORIGIN,
  provinceMeta,
  recommendationMeta,
  regencyMeta,
  savedMeta,
  searchMeta,
  slugify,
  swipeMeta,
  type PageMeta,
  type Totals,
} from "../src/lib/meta.ts"
import { parse } from "../src/lib/router.ts"
import { shareFor } from "../src/lib/share.ts"
import { renderOg } from "./og.ts"

const dist = join(import.meta.dirname, "..", ".cloudflare", "output", "v1", "workers", "default", "assets")
const template = readFileSync(join(dist, "index.html"), "utf8")
const raw = JSON.parse(readFileSync(join(dist, "formasi.json"), "utf8"))

type Row = { agency: string; title: string; province: string; regency: string; seats: number }
const rows: Row[] = raw.rows.map((r: unknown[]) => ({
  agency: raw.agencies[r[0] as number],
  title: raw.titles[r[1] as number],
  province: r[4] as string,
  regency: r[5] as string,
  seats: r[7] as number,
}))
const data = decodeDataset(raw)
const provinceName = (id: string): string => raw.provinces[id] ?? "Ditentukan instansi"
const PROVINCE_LEVEL = "tingkat-provinsi"

function totals(list: Row[]): Totals {
  return { seats: list.reduce((s, r) => s + r.seats, 0), formasi: list.length, agencies: new Set(list.map((r) => r.agency)).size }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const fmt = new Intl.NumberFormat("id-ID")

type Link = { href: string; label: string }

function render(meta: PageMeta, links: Link[]) {
  const url = ORIGIN + meta.path
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(meta.title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(meta.title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${ORIGIN}${ogImagePath(meta.path)}$2`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*(")/, `$1${esc(bareTitle(meta.title))}$2`)
    .replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${ORIGIN}${ogImagePath(meta.path)}$2`)
  if (meta.noindex) html = html.replace("</head>", `  <meta name="robots" content="noindex" />\n  </head>`)
  const list = links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join("")
  const summary = `<div class="sr-only"><h1>${esc(bareTitle(meta.title))}</h1><p>${esc(meta.description)}</p>${list ? `<ul>${list}</ul>` : ""}</div>`
  return html.replace('<div id="root"></div>', `<div id="root">${summary}</div>`)
}

const pages: { meta: PageMeta; links: Link[] }[] = []
const nav: Link[] = [
  { href: "/mulai", label: "Rekomendasi formasi sesuai profilmu" },
  { href: "/peta", label: "Peta formasi per provinsi" },
  { href: "/jurusan", label: "Cek formasi sesuai jurusan" },
  { href: "/cari", label: "Cari formasi" },
  { href: "/instansi", label: "Formasi per instansi" },
  { href: "/gaji", label: "Gaji formasi dari tertinggi" },
]

const provinceIds = Object.keys(raw.provinces)
const provinceSlug = (id: string) => slugify(provinceName(id))
const byProvince = new Map<string, Row[]>()
for (const r of rows) (byProvince.get(r.province) ?? byProvince.set(r.province, []).get(r.province)!).push(r)
const ranked = provinceIds.filter((id) => byProvince.has(id)).sort((a, b) => totals(byProvince.get(b)!).seats - totals(byProvince.get(a)!).seats)
const provinceLinks = ranked.map((id) => ({ href: `/peta/${provinceSlug(id)}`, label: `Formasi CPNS 2026 ${provinceName(id)} (${fmt.format(totals(byProvince.get(id)!).seats)} kursi)` }))

pages.push({ meta: homeMeta(totals(rows)), links: [...nav, ...provinceLinks] })
pages.push({ meta: mapMeta(totals(rows), provinceIds.filter((id) => !id.startsWith("R-") && id !== "X").length), links: provinceLinks })
pages.push({ meta: jurusanMeta(), links: nav })
pages.push({ meta: searchMeta(), links: nav })
pages.push({ meta: gajiMeta(), links: nav })
pages.push({ meta: swipeMeta(), links: nav })
pages.push({ meta: savedMeta(), links: nav })
pages.push({ meta: onboardingMeta(), links: nav })
pages.push({ meta: recommendationMeta(), links: nav })

// Education levels. The ~3,000 major pages under them aren't prerendered; the share server covers their head.
const levels = LEVEL_ORDER.filter((l) => data.majorLevels.includes(l))
const levelRows = (level: string) => data.rows.filter((r) => r.majors.some((m) => data.majorLevels[m] === level))
pages.push({ meta: educationMeta(totals(rows)), links: levels.map((l) => ({ href: levelPath(l), label: `Formasi CPNS 2026 lulusan ${levelLabel(l)}` })) })
for (const level of levels) pages.push({ meta: levelMeta(levelLabel(level), levelPath(level), totals(levelRows(level))), links: [{ href: "/pendidikan", label: "Semua jenjang" }] })

for (const id of ranked) {
  const list = byProvince.get(id)!
  const slug = provinceSlug(id)
  const byRegency = new Map<string, Row[]>()
  for (const r of list) (byRegency.get(r.regency) ?? byRegency.set(r.regency, []).get(r.regency)!).push(r)
  const regencies = [...byRegency.keys()].filter(Boolean)
  const regLinks = [...byRegency.entries()]
    .sort((a, b) => totals(b[1]).seats - totals(a[1]).seats)
    .map(([reg, rs]) => ({ href: `/peta/${slug}/${reg ? slugify(reg) : PROVINCE_LEVEL}`, label: `Formasi CPNS 2026 ${reg || `tingkat provinsi ${provinceName(id)}`} (${fmt.format(totals(rs).seats)} kursi)` }))
  pages.push({ meta: provinceMeta(provinceName(id), slug, totals(list), regencies.length), links: regLinks })
  for (const [reg, rs] of byRegency) {
    const path = `/peta/${slug}/${reg ? slugify(reg) : PROVINCE_LEVEL}`
    const titles = [...new Set(rs.map((r) => r.title))].slice(0, 30).map((t) => ({ href: `/cari?q=${encodeURIComponent(t)}`, label: t }))
    pages.push({ meta: regencyMeta(reg || "Tingkat provinsi", provinceName(id), path, totals(rs)), links: [{ href: `/peta/${slug}`, label: `Semua formasi ${provinceName(id)}` }, ...titles] })
  }
}

const byAgency = new Map<string, Row[]>()
for (const r of rows) (byAgency.get(r.agency) ?? byAgency.set(r.agency, []).get(r.agency)!).push(r)
const agencyLinks = [...byAgency.entries()]
  .sort((a, b) => totals(b[1]).seats - totals(a[1]).seats)
  .map(([a, rs]) => ({ href: `/instansi/${slugify(a)}`, label: `Formasi CPNS 2026 ${a} (${fmt.format(totals(rs).seats)} kursi)` }))
pages.push({ meta: agencyListMeta(totals(rows)), links: agencyLinks })
for (const [a, rs] of byAgency) {
  pages.push({ meta: agencyMeta(a, slugify(a), totals(rs), new Set(rs.map((r) => r.title)).size), links: [{ href: "/instansi", label: "Semua instansi" }] })
}

const seen = new Set<string>()
for (const { meta, links } of pages) {
  if (seen.has(meta.path)) throw new Error(`duplicate page ${meta.path}`)
  seen.add(meta.path)
  const file = meta.path === "/" ? join(dist, "index.html") : join(dist, `${meta.path.slice(1)}.html`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, render(meta, links))
  const image = join(dist, ogImagePath(meta.path).slice(1))
  mkdirSync(dirname(image), { recursive: true })
  writeFileSync(image, await renderOg(shareFor(data, parse(meta.path)).card))
}

const today = new Date().toISOString().slice(0, 10)
const urls = pages.filter((p) => !p.meta.noindex).map((p) => `  <url><loc>${ORIGIN}${p.meta.path === "/" ? "/" : p.meta.path}</loc><lastmod>${today}</lastmod></url>`)
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`)

console.log(`prerender: ${pages.length} pages, ${urls.length} in the sitemap`)
