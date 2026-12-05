import { useEffect, useState } from "react"

import { slugify } from "./meta"

export type Formasi = {
  key: number
  id: string
  agency: string
  title: string
  majors: number[]
  location: string
  province: string
  regency: string
  type: string
  seats: number
  ageMin: number | null
  ageMax: number | null
  payMin: number | null
  payMax: number | null
  needsStr: boolean
}

export type Dataset = {
  event: string
  fetchedAt: string
  agencies: string[]
  titles: string[]
  majors: string[]
  majorLevels: string[]
  types: string[]
  provinces: Record<string, string>
  rows: Formasi[]
  totalSeats: number
}

type RawRow = [
  number,
  number,
  number[],
  string,
  string,
  string,
  number,
  number,
  number | null,
  number | null,
  number | null,
  number | null,
  number,
  string,
]

type RawDataset = Omit<Dataset, "rows" | "totalSeats"> & { rows: RawRow[] }

let cache: Promise<Dataset> | null = null

function load(): Promise<Dataset> {
  cache ??= fetch("/formasi.json")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<RawDataset>
    })
    .then((raw) => {
      const rows = raw.rows.map<Formasi>((r, key) => ({
        key,
        agency: raw.agencies[r[0]],
        title: raw.titles[r[1]],
        majors: r[2],
        location: r[3],
        province: r[4],
        regency: r[5],
        type: raw.types[r[6]],
        seats: r[7],
        ageMin: r[8],
        ageMax: r[9],
        payMin: r[10],
        payMax: r[11],
        needsStr: r[12] === 1,
        id: r[13],
      }))
      const shaped = import.meta.env.DEV ? applyFixture(raw, rows) : rows
      return {
        ...raw,
        rows: shaped,
        totalSeats: shaped.reduce((sum, r) => sum + r.seats, 0),
      }
    })
    .catch((err) => {
      cache = null
      throw err
    })
  return cache
}

/** Dev-only fixtures, chosen with ?data=worst|empty|one. Worst rows use the dataset's real extremes. */
function applyFixture(raw: RawDataset, rows: Formasi[]): Formasi[] {
  const mode = new URLSearchParams(location.search).get("data")
  if (mode === "empty") return []
  if (mode === "one") return rows.slice(0, 1).map((r) => ({ ...r, seats: 1 }))
  if (mode !== "worst") return rows
  const longest = (xs: string[]) => xs.reduce((a, b) => (b.length > a.length ? b : a))
  const longestAgency = longest(raw.agencies)
  const longestLoc = longest(rows.map((r) => r.location))
  const base = rows[0]
  const worst: Formasi[] = [
    { ...base, id: "worst-0001", title: longest(raw.titles), agency: longestAgency, location: longestLoc, province: "16", regency: "Kab. Penukal Abab Lematang Ilir", type: "PENYANDANG DISABILITAS", seats: 2644, majors: raw.majors.slice(0, 350).map((_, i) => i), payMin: null, payMax: null, ageMin: null, ageMax: null, needsStr: true },
    { ...base, id: "worst-0002", title: "Analis", agency: "Badan Intelijen Negara", location: "Unit Pusat 1", province: "X", regency: "", type: "UMUM", seats: 1, majors: [raw.majors.indexOf(longest(raw.majors))], payMin: 19_000_000, payMax: 19_000_000 },
    { ...base, id: "worst-0003", title: "PRANATA KOMPUTER AHLI PERTAMA - PENATA KELOLA SISTEM DAN TEKNOLOGI INFORMASI", agency: longestAgency, location: longestLoc, province: "R-JBN", regency: "", seats: 2643, majors: [] },
  ]
  return [...rows, ...worst].map((r, key) => ({ ...r, key }))
}

export type DataState =
  | { status: "loading" }
  | { status: "error"; error: string; retry: () => void }
  | { status: "ready"; data: Dataset }

export function useFormasi(): DataState {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<DataState>({ status: "loading" })

  useEffect(() => {
    let alive = true
    const demo = new URLSearchParams(location.search).get("state")
    if (demo === "loading") return
    if (demo === "error") {
      setState({ status: "error", error: "Gagal memuat data", retry: () => setAttempt((a) => a + 1) })
      return
    }
    setState({ status: "loading" })
    load().then(
      (data) => alive && setState({ status: "ready", data }),
      () =>
        alive &&
        setState({
          status: "error",
          error: "Gagal memuat data",
          retry: () => setAttempt((a) => a + 1),
        })
    )
    return () => {
      alive = false
    }
  }, [attempt])

  return state
}

const rupiah = new Intl.NumberFormat("id-ID")

export function formatPay(min: number | null, max: number | null) {
  if (!min && !max) return "–"
  const m = (v: number) => `${(v / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
  if (min && max && min !== max) return `Rp${m(min)} – ${m(max)}`
  return `Rp${m((min || max)!)}`
}

export function formatNumber(n: number) {
  return rupiah.format(n)
}

export function formatAge(min: number | null, max: number | null) {
  if (min == null && max == null) return "–"
  if (min != null && max != null) return `${min}–${max} th`
  return `${min ?? max} th`
}

export function provinceName(data: Dataset, id: string) {
  return data.provinces[id] ?? "Ditentukan instansi"
}

/** Short place line: regency when known, else province. */
export function placeLabel(data: Dataset, row: Formasi) {
  const prov = provinceName(data, row.province)
  return row.regency ? `${row.regency}, ${prov}` : prov
}

export function titleCase(s: string) {
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
}

/** Major labels are like "S-1 KEPERAWATAN"; keep the level, title-case the rest. */
export function majorLabel(s: string) {
  const i = s.indexOf(" ")
  if (i === -1) return s
  return `${s.slice(0, i)} ${titleCase(s.slice(i + 1))}`
}

/** Education levels in the order a reader expects, low to high. */
export const LEVEL_ORDER = ["SLTA", "D-III", "D-IV", "S-1", "PROFESI", "S-2", "SPESIALIS", "S-3", "LAINNYA"]

/** "SLTA" and "S-1" stay as they are; word levels like "LAINNYA" become "Lainnya". */
export function levelLabel(level: string) {
  return /^[A-Z]{5,}$/.test(level) ? titleCase(level) : level
}

export function levelSlug(level: string) {
  return slugify(level)
}

/** Accepts a level slug ("s-1") or the raw level ("S-1"). */
export function levelFromSlug(data: Dataset, slug: string) {
  return data.majorLevels.find((l) => l === slug || levelSlug(l) === slug) ?? null
}

/**
 * Accepts a major slug or its raw name, within one level. Returns every matching
 * index, since a few majors are spelled two ways ("&" and "dan") and share a slug.
 */
export function majorsFromSlug(data: Dataset, level: string, slug: string) {
  const out: number[] = []
  data.majors.forEach((m, i) => data.majorLevels[i] === level && (m === slug || slugify(m) === slug) && out.push(i))
  return out
}

export function levelPath(level: string) {
  return `/pendidikan/${levelSlug(level)}`
}

/** Path of the page that lists every formation open to one major. */
export function majorPath(data: Dataset, major: number) {
  return `${levelPath(data.majorLevels[major])}/${slugify(data.majors[major])}`
}

/** Query value for a major on the jurusan page, e.g. "s-1-kehutanan". */
export function majorParam(data: Dataset, major: number) {
  return slugify(data.majors[major])
}

/**
 * The major from `?jurusan=s-1-hukum`, so a shared link works without the sender's Jurusanku.
 * A few majors share a slug ("&" and "dan"); prefer the one already in Jurusanku.
 */
export function majorFromParam(data: Dataset, param: string | null, mine: number | null = null) {
  if (!param) return null
  if (mine != null && slugify(data.majors[mine]) === param) return mine
  const i = data.majors.findIndex((m) => slugify(m) === param)
  return i === -1 ? null : i
}

export function matchesMajor(row: Formasi, major: number | null) {
  return major == null || row.majors.includes(major)
}

export function matchesAge(row: Formasi, age: number | null) {
  if (age == null) return true
  if (row.ageMin != null && age < row.ageMin) return false
  if (row.ageMax != null && age > row.ageMax) return false
  return true
}

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
}

/** Province tile-grid cartogram: [id, short code, column, row]. */
export const PROVINCE_TILES: [string, string, number, number][] = [
  ["11", "AC", 0, 0],
  ["12", "SU", 1, 1],
  ["14", "RI", 2, 1],
  ["21", "KR", 3, 1],
  ["13", "SB", 1, 2],
  ["15", "JA", 2, 2],
  ["19", "BB", 3, 2],
  ["17", "BE", 2, 3],
  ["16", "SS", 3, 3],
  ["18", "LA", 3, 4],
  ["31", "JK", 5, 4],
  ["36", "BT", 4, 5],
  ["32", "JB", 5, 5],
  ["33", "JT", 6, 5],
  ["34", "YO", 6, 6],
  ["35", "JI", 7, 5],
  ["51", "BA", 8, 5],
  ["52", "NB", 9, 5],
  ["53", "NT", 10, 5],
  ["61", "KB", 5, 2],
  ["62", "KT", 6, 2],
  ["65", "KU", 7, 0],
  ["64", "KI", 7, 1],
  ["63", "KS", 7, 2],
  ["75", "GO", 9, 0],
  ["71", "SA", 10, 0],
  ["72", "ST", 9, 1],
  ["76", "SR", 8, 2],
  ["73", "SN", 9, 2],
  ["74", "SG", 10, 2],
  ["82", "MU", 11, 1],
  ["81", "MA", 11, 3],
  ["92", "PD", 12, 1],
  ["91", "PB", 13, 1],
  ["94", "PA", 14, 1],
  ["95", "PT", 13, 2],
  ["96", "PE", 14, 2],
  ["93", "PS", 14, 3],
]

export const SPECIAL_PLACES = ["R-SUM", "R-JBN", "R-KAL", "R-SUL", "R-MAP", "X"]

export function seatsBy<K extends string>(rows: Formasi[], keyOf: (r: Formasi) => K) {
  const out = new Map<K, number>()
  for (const r of rows) out.set(keyOf(r), (out.get(keyOf(r)) ?? 0) + r.seats)
  return out
}

export const ISLANDS = [
  { id: "sum", label: "Sumatera", regional: "R-SUM", test: (p: string) => p.startsWith("1") || p === "21" },
  { id: "jaw", label: "Jawa", regional: "R-JBN", test: (p: string) => p.startsWith("3") },
  { id: "bnt", label: "Bali & Nusa Tenggara", regional: "R-JBN", test: (p: string) => p.startsWith("5") },
  { id: "kal", label: "Kalimantan", regional: "R-KAL", test: (p: string) => p.startsWith("6") },
  { id: "sul", label: "Sulawesi", regional: "R-SUL", test: (p: string) => p.startsWith("7") },
  { id: "map", label: "Maluku & Papua", regional: "R-MAP", test: (p: string) => p.startsWith("8") || p.startsWith("9") },
] as const

/** Special formation types a person can opt into. Everything else is "UMUM". */
export const SPECIAL_TYPES = [
  { value: "PENYANDANG DISABILITAS", label: "Disabilitas" },
  { value: "PUTRA/PUTRI PAPUA", label: "Putra/putri Papua" },
  { value: "LULUSAN TERBAIK", label: "Cumlaude" },
] as const

export function inIsland(row: Formasi, islandId: string) {
  const isl = ISLANDS.find((i) => i.id === islandId)
  return !!isl && (isl.test(row.province) || row.province === isl.regional)
}

/** Approximate province centroids as [lon, lat]. */
export const CENTROIDS: Record<string, [number, number]> = {
  "11": [96.7, 4.4], "12": [99.0, 2.2], "13": [100.5, -0.8], "14": [101.7, 0.3], "15": [103.0, -1.6],
  "16": [104.2, -3.3], "17": [102.3, -3.8], "18": [105.0, -5.0], "19": [106.4, -2.3], "21": [104.6, 1.1],
  "31": [106.8, -6.2], "32": [107.6, -6.9], "33": [110.2, -7.1], "34": [110.4, -7.8], "35": [112.5, -7.5],
  "36": [106.1, -6.4], "51": [115.2, -8.4], "52": [117.4, -8.6], "53": [121.1, -9.5], "61": [110.5, -0.1],
  "62": [113.4, -1.6], "63": [115.3, -2.9], "64": [116.4, 0.5], "65": [116.6, 3.0], "71": [124.8, 1.2],
  "72": [121.4, -1.4], "73": [120.0, -4.0], "74": [122.3, -4.1], "75": [122.5, 0.6], "76": [119.3, -2.6],
  "81": [129.5, -3.4], "82": [127.8, 0.8], "91": [133.2, -1.3], "92": [131.5, -1.0], "93": [139.5, -7.5],
  "94": [140.0, -2.8], "95": [136.5, -3.6], "96": [139.0, -4.1],
}

const AGENCY_SHORT: Record<string, string> = {
  "Kementerian Kesehatan": "Kemenkes",
  "Kementerian Kehutanan": "Kemenhut",
  "Kementerian Agama": "Kemenag",
  "Kementerian Pendidikan Dasar dan Menengah": "Kemendikdasmen",
  "Kementerian Pertanian": "Kementan",
  "Kepolisian Negara": "Polri",
  "Kementerian Imigrasi dan Pemasyarakatan": "Imipas",
  "Kementerian Keuangan": "Kemenkeu",
  "Kementerian Kelautan dan Perikanan": "KKP",
  "Kementerian Hukum": "Kemenkum",
  "Kementerian Hak Asasi Manusia": "KemenHAM",
  "Kementerian Koperasi": "Kemenkop",
  "Kementerian Luar Negeri": "Kemlu",
  "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": "Kemendukbangga/BKKBN",
  "Badan Pengawasan Keuangan dan Pembangunan": "BPKP",
  "Badan Pemeriksa Keuangan": "BPK",
  "Badan Pusat Statistik": "BPS",
  "Badan Siber dan Sandi Negara": "BSSN",
  "Badan Intelijen Negara": "BIN",
  "Badan Gizi Nasional": "BGN",
  "Kejaksaan Republik Indonesia": "Kejaksaan",
  "Mahkamah Agung RI": "Mahkamah Agung",
}

export function agencyShort(name: string) {
  return AGENCY_SHORT[name] ?? name
}

/** A stable hue per string, for agency color coding. */
export function hueOf(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % 360
}

const AGENCY_LOGO: Record<string, string> = {
  "Badan Gizi Nasional": "logo_badan_gizi_nasional_bgn.webp",
  "Badan Intelijen Negara": "logo_badan_intelijen_negara_bin.webp",
  "Badan Pemeriksa Keuangan": "logo_badan_pemeriksa_keuangan_bpk.webp",
  "Badan Pengawasan Keuangan dan Pembangunan": "logo_badan_pengawasan_keuangan_dan_pembangunan_bpkp.webp",
  "Badan Pusat Statistik": "logo_badan_pusat_statistik_bps.webp",
  "Badan Siber dan Sandi Negara": "logo_badan_siber_dan_sandi_negara_bssn.webp",
  "Kejaksaan Republik Indonesia": "logo_kejaksaan_agung_kejagung.webp",
  "Kementerian Agama": "logo_kementerian_agama_kemenag.webp",
  "Kementerian Hak Asasi Manusia": "logo_kementerian_hak_asasi_manusia_kemenham.webp",
  "Kementerian Hukum": "logo_kementerian_hukum_kemenkum.webp",
  "Kementerian Imigrasi dan Pemasyarakatan": "logo_kementerian_imigrasi_dan_pemasyarakatan_kemenimipas.webp",
  "Kementerian Kehutanan": "logo_kementerian_kehutanan_kemenhut.webp",
  "Kementerian Kelautan dan Perikanan": "logo_kementerian_kelautan_dan_perikanan_kkp.webp",
  "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": "logo_kementerian_kependudukan_dan_pembangunan_keluarga_kemendukbangga.webp",
  "Kementerian Kesehatan": "logo_kementerian_kesehatan_kemenkes.webp",
  "Kementerian Keuangan": "logo_kementerian_keuangan_kemenkeu.webp",
  "Kementerian Koperasi": "logo_kementerian_koperasi_kemenkop.webp",
  "Kementerian Luar Negeri": "logo_kementerian_luar_negeri_kemlu.webp",
  "Kementerian Pendidikan Dasar dan Menengah": "logo_kementerian_pendidikan_dasar_dan_menengah_kemendikdasmen.webp",
  "Kementerian Pertanian": "logo_kementerian_pertanian_kementan.webp",
  "Kepolisian Negara": "logo_kepolisian_negara_republik_indonesia_polri.webp",
  "Mahkamah Agung RI": "logo_mahkamah_agung_ma.webp"
}

export function agencyLogo(name: string) {
  const file = AGENCY_LOGO[name]
  return file ? `/logos/${file}` : null
}

export const PROVINCE_LEVEL_SLUG = "tingkat-provinsi"

export function provinceSlug(data: Dataset, id: string) {
  return slugify(provinceName(data, id))
}

/** Accepts a slug, or a province id from old links. */
export function provinceFromSlug(data: Dataset, slug: string) {
  if (data.provinces[slug]) return slug
  return Object.keys(data.provinces).find((id) => provinceSlug(data, id) === slug) ?? null
}

/** Accepts a slug, or the full name from old links. Returns "" for the province level. */
export function regencyFromSlug(data: Dataset, prov: string, slug: string) {
  if (slug === PROVINCE_LEVEL_SLUG || slug === "__prov") return ""
  for (const r of data.rows) if (r.province === prov && r.regency && (slugify(r.regency) === slug || r.regency === slug)) return r.regency
  return null
}

export function agencyFromSlug(data: Dataset, slug: string) {
  return data.agencies.find((a) => slugify(a) === slug || a === slug) ?? null
}

export function provincePath(data: Dataset, id: string) {
  return `/peta/${provinceSlug(data, id)}`
}

export function regencyPath(data: Dataset, id: string, regency: string) {
  return `${provincePath(data, id)}/${regency ? slugify(regency) : PROVINCE_LEVEL_SLUG}`
}

export function agencyPath(agency: string) {
  return `/instansi/${slugify(agency)}`
}
