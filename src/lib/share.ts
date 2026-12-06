// What a shared link shows: the title, description and share card for any page,
// including the ones a query changes (?f=, ?q=, ?jurusan= with its filters, ?t=). Used by the
// prerender for every page path and by the share server for links with a query.
import {
  agencyFromSlug,
  agencyShort,
  formatAge,
  formatNumber,
  formatPay,
  jurusanScope,
  levelFromSlug,
  levelLabel,
  majorFromParam,
  majorLabel,
  majorsFromSlug,
  matchesScope,
  placeLabel,
  provinceFromSlug,
  provinceName,
  regencyFromSlug,
  scopeWords,
  SPECIAL_PLACES,
  titleCase,
  type Dataset,
  type Formasi,
} from "./formasi"
import { formasiTitle, type PageMeta } from "./meta"
import { metaFor } from "./page-meta"
import type { Route } from "./router"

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

export type Share = { meta: PageMeta; title: string; description: string; card: OgCard }

const n = formatNumber

function seatsByProvince(rows: Formasi[]) {
  const out = new Map<string, number>()
  for (const r of rows) out.set(r.province, (out.get(r.province) ?? 0) + r.seats)
  return out
}

function count(rows: Formasi[]) {
  let seats = 0
  const agencies = new Set<string>()
  const titles = new Set<string>()
  const regencies = new Set<string>()
  for (const r of rows) {
    seats += r.seats
    agencies.add(r.agency)
    titles.add(r.title)
    if (r.regency) regencies.add(r.regency)
  }
  return { seats, formasi: rows.length, agencies: agencies.size, titles: titles.size, regencies: regencies.size }
}

const seats = (rows: Formasi[], line: string) => ({ value: n(count(rows).seats), label: "kursi", line })
const formasiLine = (rows: Formasi[]) => {
  const c = count(rows)
  return `${n(c.formasi)} formasi · ${n(c.agencies)} instansi`
}

// Province and agency datasets are cached per dataset, since every card needs the full map.
const allSeats = new WeakMap<Dataset, Map<string, number>>()
function everywhere(data: Dataset) {
  let m = allSeats.get(data)
  if (!m) allSeats.set(data, (m = seatsByProvince(data.rows)))
  return m
}

function cardFor(data: Dataset, route: Route): OgCard {
  const [first, a, b] = route.segments
  const all = everywhere(data)
  const plain = (title: string, line: string): OgCard => ({ title, line, values: all })
  const total: OgCard["stat"] = seats(data.rows, formasiLine(data.rows))

  switch (first) {
    case "peta": {
      const prov = a ? provinceFromSlug(data, a) : null
      if (prov == null) {
        const provinces = Object.keys(data.provinces).filter((id) => !SPECIAL_PLACES.includes(id)).length
        return { title: "Peta formasi per provinsi", stat: { ...total, line: `${n(data.rows.length)} formasi · ${provinces} provinsi` }, values: all }
      }
      const provRows = data.rows.filter((r) => r.province === prov)
      const reg = b ? regencyFromSlug(data, prov, b) : null
      if (reg != null) {
        const regRows = provRows.filter((r) => r.regency === reg)
        return { kicker: provinceName(data, prov), title: reg || "Tingkat provinsi", stat: seats(regRows, formasiLine(regRows)), values: all, highlight: prov }
      }
      const c = count(provRows)
      return {
        kicker: SPECIAL_PLACES.includes(prov) ? undefined : "Provinsi",
        title: provinceName(data, prov),
        stat: seats(provRows, `${n(c.formasi)} formasi · ${c.regencies ? `${c.regencies} kab/kota` : `${c.agencies} instansi`}`),
        values: all,
        highlight: prov,
      }
    }
    case "instansi": {
      const agency = a ? agencyFromSlug(data, a) : null
      if (!agency) return { title: "Formasi per instansi", stat: { ...total, line: `${data.agencies.length} instansi pusat` }, values: all }
      const rows = data.rows.filter((r) => r.agency === agency)
      const short = agencyShort(agency)
      const t = route.query.get("t")
      const titleRows = t ? rows.filter((r) => r.title === t) : []
      // Same short form as the treemap: "PRANATA KOMPUTER AHLI PERTAMA - PENATA KELOLA ..." keeps the part after the dash.
      const label = t && titleCase(t.includes(" - ") ? t.split(" - ").slice(1).join(" - ") : t)
      if (titleRows.length) return { kicker: short, title: label!, stat: seats(titleRows, `${n(titleRows.length)} formasi`), values: seatsByProvince(titleRows) }
      const c = count(rows)
      return { kicker: short === agency ? "Instansi" : agency, title: short, stat: seats(rows, `${n(c.formasi)} formasi · ${n(c.titles)} jabatan`), values: seatsByProvince(rows) }
    }
    case "jurusan": {
      const major = majorFromParam(data, route.query.get("jurusan"))
      if (major == null) return plain("Cek formasi sesuai jurusan", "Isi jurusan, usia dan wilayah, lalu lihat formasi yang bisa kamu lamar.")
      const scope = jurusanScope(route.query, data)
      const rows = data.rows.filter((r) => r.majors.includes(major) && matchesScope(r, scope))
      // The filters sit above the major as one phrase: "Umur 27, di Kalimantan".
      const words = scopeWords(scope, data).join(", ")
      const kicker = words ? words[0].toUpperCase() + words.slice(1) : "Formasi untuk jurusan"
      return { kicker, title: majorLabel(data.majors[major]), stat: seats(rows, formasiLine(rows)), values: seatsByProvince(rows) }
    }
    case "pendidikan": {
      const level = a ? levelFromSlug(data, a) : null
      if (level == null) return { title: "Formasi per jenjang pendidikan", stat: total, values: all }
      const majors = b ? majorsFromSlug(data, level, b) : []
      if (majors.length) {
        const rows = data.rows.filter((r) => r.majors.some((m) => majors.includes(m)))
        return { kicker: "Formasi untuk jurusan", title: majorLabel(data.majors[majors[0]]), stat: seats(rows, formasiLine(rows)), values: seatsByProvince(rows) }
      }
      const rows = data.rows.filter((r) => r.majors.some((m) => data.majorLevels[m] === level))
      return { kicker: "Jenjang", title: `Lulusan ${levelLabel(level)}`, stat: seats(rows, formasiLine(rows)), values: seatsByProvince(rows) }
    }
    case "cari": {
      const q = route.query.get("q")?.trim()
      if (q) return { kicker: "Cari formasi", title: `“${q.slice(0, 80)}”`, line: "Lihat formasi yang cocok dengan pencarian ini.", values: all }
      return plain("Cari formasi", "Cari dengan jabatan, jurusan, jenjang atau kota.")
    }
    case "gaji":
      return plain("Gaji formasi dari tertinggi", "Urutkan menurut gaji maksimal, gaji awal atau jumlah kursi.")
    case "geser":
      return plain("Geser formasi", "Kanan untuk simpan, kiri untuk lewati.")
    case "incaran":
      return plain("Formasi incaran", "Simpan formasi, lalu bandingkan berdampingan.")
    case "mulai":
      return plain(a === "hasil" ? "Formasi untukmu" : "Rekomendasi formasi untukmu", "Jawab 4 pertanyaan, lalu lihat formasi yang paling cocok.")
    default:
      return { title: "Cari formasi sesuai jurusanmu", stat: total, values: all }
  }
}

/** The formation a `?f=` link opens, or null. */
export function detailFor(data: Dataset, route: Route) {
  const key = route.query.get("f")
  return key && /^\d+$/.test(key) ? (data.rows[Number(key)] ?? null) : null
}

export function shareFor(data: Dataset, route: Route): Share {
  const meta = metaFor(data, route, null)
  const row = detailFor(data, route)
  if (!row) return { meta, title: meta.title, description: meta.description, card: cardFor(data, route) }

  const place = placeLabel(data, row)
  const pay = formatPay(row.payMin, row.payMax)
  const age = formatAge(row.ageMin, row.ageMax)
  const facts = [`${n(row.seats)} kursi`, pay !== "–" && `gaji ${pay}`, age !== "–" && `usia ${age}`].filter(Boolean).join(", ")
  return {
    meta,
    title: formasiTitle(titleCase(row.title), agencyShort(row.agency), place),
    description: `${titleCase(row.title)} di ${row.agency}, ${place}: ${facts}. Formasi CASN 2026, bukan situs resmi.`,
    card: {
      kicker: agencyShort(row.agency),
      title: titleCase(row.title),
      stat: { value: n(row.seats), label: "kursi", line: place },
      values: everywhere(data),
      highlight: row.province,
    },
  }
}
