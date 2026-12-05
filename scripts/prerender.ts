// Writes one HTML file per page into dist/ with its own title, description,
// canonical and share tags, plus a hidden summary and links for crawlers, and
// one share image per page into dist/og/.
// Runs after `vite build` (Node strips the types).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { agencyShort } from "../src/lib/agencies.ts"
import {
  agencyListMeta,
  agencyMeta,
  bareTitle,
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
import { renderOg, type OgCard } from "./og.ts"

const dist = join(import.meta.dirname, "..", "dist")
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

const pages: { meta: PageMeta; links: Link[]; card: OgCard }[] = []
const nav: Link[] = [
  { href: "/mulai", label: "Rekomendasi formasi sesuai profilmu" },
  { href: "/peta", label: "Peta formasi per provinsi" },
  { href: "/jurusan", label: "Cek formasi sesuai jurusan" },
  { href: "/cari", label: "Cari formasi" },
  { href: "/instansi", label: "Formasi per instansi" },
  { href: "/gaji", label: "Gaji formasi dari tertinggi" },
]

const seatsByProvince = (list: Row[]) => {
  const out = new Map<string, number>()
  for (const r of list) out.set(r.province, (out.get(r.province) ?? 0) + r.seats)
  return out
}
const allSeats = seatsByProvince(rows)
const all = totals(rows)
const totalStat = { value: fmt.format(all.seats), label: "kursi", line: `${fmt.format(all.formasi)} formasi · ${all.agencies} instansi` }
const plain = (title: string, line: string): OgCard => ({ title, line, values: allSeats })

const provinceIds = Object.keys(raw.provinces)
const provinceSlug = (id: string) => slugify(provinceName(id))
const byProvince = new Map<string, Row[]>()
for (const r of rows) (byProvince.get(r.province) ?? byProvince.set(r.province, []).get(r.province)!).push(r)
const ranked = provinceIds.filter((id) => byProvince.has(id)).sort((a, b) => totals(byProvince.get(b)!).seats - totals(byProvince.get(a)!).seats)
const provinceLinks = ranked.map((id) => ({ href: `/peta/${provinceSlug(id)}`, label: `Formasi CPNS 2026 ${provinceName(id)} (${fmt.format(totals(byProvince.get(id)!).seats)} kursi)` }))

const mainProvinces = provinceIds.filter((id) => !id.startsWith("R-") && id !== "X").length
pages.push({ meta: homeMeta(all), links: [...nav, ...provinceLinks], card: { title: "Cari formasi sesuai jurusanmu", stat: totalStat, values: allSeats } })
pages.push({
  meta: mapMeta(all, mainProvinces),
  links: provinceLinks,
  card: { title: "Peta formasi per provinsi", stat: { ...totalStat, line: `${fmt.format(all.formasi)} formasi · ${mainProvinces} provinsi` }, values: allSeats },
})
pages.push({ meta: jurusanMeta(), links: nav, card: plain("Cek formasi sesuai jurusan", "Isi jurusan, usia dan wilayah, lalu lihat formasi yang bisa kamu lamar.") })
pages.push({ meta: searchMeta(), links: nav, card: plain("Cari formasi", "Cari dengan jabatan, jurusan, jenjang atau kota.") })
pages.push({ meta: gajiMeta(), links: nav, card: plain("Gaji formasi dari tertinggi", "Urutkan menurut gaji maksimal, gaji awal atau jumlah kursi.") })
pages.push({ meta: swipeMeta(), links: nav, card: plain("Geser formasi", "Kanan untuk simpan, kiri untuk lewati.") })
pages.push({ meta: savedMeta(), links: nav, card: plain("Formasi incaran", "Simpan formasi, lalu bandingkan berdampingan.") })
pages.push({ meta: onboardingMeta(), links: nav, card: plain("Rekomendasi formasi untukmu", "Jawab 4 pertanyaan, lalu lihat formasi yang paling cocok.") })
pages.push({ meta: recommendationMeta(), links: nav, card: plain("Formasi untukmu", "Jawab 4 pertanyaan, lalu lihat formasi yang paling cocok.") })

for (const id of ranked) {
  const list = byProvince.get(id)!
  const slug = provinceSlug(id)
  const byRegency = new Map<string, Row[]>()
  for (const r of list) (byRegency.get(r.regency) ?? byRegency.set(r.regency, []).get(r.regency)!).push(r)
  const regencies = [...byRegency.keys()].filter(Boolean)
  const regLinks = [...byRegency.entries()]
    .sort((a, b) => totals(b[1]).seats - totals(a[1]).seats)
    .map(([reg, rs]) => ({ href: `/peta/${slug}/${reg ? slugify(reg) : PROVINCE_LEVEL}`, label: `Formasi CPNS 2026 ${reg || `tingkat provinsi ${provinceName(id)}`} (${fmt.format(totals(rs).seats)} kursi)` }))
  const pt = totals(list)
  const mainProvince = !id.startsWith("R-") && id !== "X"
  pages.push({
    meta: provinceMeta(provinceName(id), slug, pt, regencies.length),
    links: regLinks,
    card: {
      kicker: mainProvince ? "Provinsi" : undefined,
      title: provinceName(id),
      stat: { value: fmt.format(pt.seats), label: "kursi", line: `${fmt.format(pt.formasi)} formasi${regencies.length ? ` · ${regencies.length} kab/kota` : ` · ${pt.agencies} instansi`}` },
      values: allSeats,
      highlight: id,
    },
  })
  for (const [reg, rs] of byRegency) {
    const path = `/peta/${slug}/${reg ? slugify(reg) : PROVINCE_LEVEL}`
    const titles = [...new Set(rs.map((r) => r.title))].slice(0, 30).map((t) => ({ href: `/cari?q=${encodeURIComponent(t)}`, label: t }))
    const rt = totals(rs)
    pages.push({
      meta: regencyMeta(reg || "Tingkat provinsi", provinceName(id), path, rt),
      links: [{ href: `/peta/${slug}`, label: `Semua formasi ${provinceName(id)}` }, ...titles],
      card: {
        kicker: provinceName(id),
        title: reg || "Tingkat provinsi",
        stat: { value: fmt.format(rt.seats), label: "kursi", line: `${fmt.format(rt.formasi)} formasi · ${rt.agencies} instansi` },
        values: allSeats,
        highlight: id,
      },
    })
  }
}

const byAgency = new Map<string, Row[]>()
for (const r of rows) (byAgency.get(r.agency) ?? byAgency.set(r.agency, []).get(r.agency)!).push(r)
const agencyLinks = [...byAgency.entries()]
  .sort((a, b) => totals(b[1]).seats - totals(a[1]).seats)
  .map(([a, rs]) => ({ href: `/instansi/${slugify(a)}`, label: `Formasi CPNS 2026 ${a} (${fmt.format(totals(rs).seats)} kursi)` }))
pages.push({
  meta: agencyListMeta(all),
  links: agencyLinks,
  card: { title: "Formasi per instansi", stat: { ...totalStat, line: `${all.agencies} instansi pusat` }, values: allSeats },
})
for (const [a, rs] of byAgency) {
  const at = totals(rs)
  const jobs = new Set(rs.map((r) => r.title)).size
  const short = agencyShort(a)
  pages.push({
    meta: agencyMeta(a, slugify(a), at, jobs),
    links: [{ href: "/instansi", label: "Semua instansi" }],
    card: {
      kicker: short === a ? "Instansi" : a,
      title: short,
      stat: { value: fmt.format(at.seats), label: "kursi", line: `${fmt.format(at.formasi)} formasi · ${fmt.format(jobs)} jabatan` },
      values: seatsByProvince(rs),
    },
  })
}

const seen = new Set<string>()
for (const { meta, links, card } of pages) {
  if (seen.has(meta.path)) throw new Error(`duplicate page ${meta.path}`)
  seen.add(meta.path)
  const file = meta.path === "/" ? join(dist, "index.html") : join(dist, `${meta.path.slice(1)}.html`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, render(meta, links))
  const image = join(dist, ogImagePath(meta.path).slice(1))
  mkdirSync(dirname(image), { recursive: true })
  writeFileSync(image, await renderOg(card))
}

const today = new Date().toISOString().slice(0, 10)
const urls = pages.filter((p) => !p.meta.noindex).map((p) => `  <url><loc>${ORIGIN}${p.meta.path === "/" ? "/" : p.meta.path}</loc><lastmod>${today}</lastmod></url>`)
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`)

console.log(`prerender: ${pages.length} pages, ${urls.length} in the sitemap`)
