import { useEffect, useState } from "react"

import { slugify } from "./meta"

export { agencyLogo, agencyShort } from "./agencies"
export { CENTROIDS } from "./geo"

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
  /** Index into `Dataset.jobdescs`, or null when the agency left it empty. */
  jobdesc: number | null
  /** Indexes into `Dataset.requirements`: the documents to upload. */
  requirements: number[]
  /** Flagged by the agency as open to applicants with a disability, also outside the disability formations. */
  openToDisabled: boolean
  /** Extra documents this formation asks for, for the "tanpa" filter. */
  extraDocs: ExtraDoc[]
}

/** A document a formation asks for. `tag` groups the extra ones a person might not have yet. */
export type Requirement = { text: string; mandatory: boolean; tag: Exclude<ExtraDoc, "str"> | null }

/** Extra documents a person can choose to avoid, in the order the filter shows them. */
export const EXTRA_DOCS = [
  { value: "str", label: "STR", long: "Surat Tanda Registrasi (STR)" },
  { value: "bahasa", label: "TOEFL/IELTS", long: "Sertifikat bahasa (TOEFL, IELTS)" },
  { value: "skck", label: "SKCK", long: "SKCK" },
  { value: "lajang", label: "Belum menikah", long: "Surat belum menikah" },
  { value: "keahlian", label: "BST/ANKAPIN", long: "Sertifikat pelaut (BST, ANKAPIN)" },
  { value: "kesehatan", label: "Surat sehat", long: "Surat sehat, tinggi badan atau buta warna" },
] as const

export type ExtraDoc = (typeof EXTRA_DOCS)[number]["value"]

export type Dataset = {
  event: string
  fetchedAt: string
  agencies: string[]
  titles: string[]
  majors: string[]
  majorLevels: string[]
  types: string[]
  provinces: Record<string, string>
  jobdescs: string[]
  requirements: Requirement[]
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
  number | null,
  number[],
  number,
]

export type RawDataset = Omit<Dataset, "rows" | "totalSeats"> & { rows: RawRow[] }

/** Turns formasi.json into named rows, the same way in the app, the prerender and the share server. */
export function decodeDataset(raw: RawDataset): Dataset {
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
    jobdesc: r[14] ?? null,
    requirements: r[15] ?? [],
    openToDisabled: r[16] === 1,
    extraDocs: extraDocsOf(raw.requirements ?? [], r[12] === 1, r[15] ?? []),
  }))
  return { ...raw, rows, totalSeats: rows.reduce((sum, r) => sum + r.seats, 0) }
}

function extraDocsOf(requirements: Requirement[], needsStr: boolean, ids: number[]): ExtraDoc[] {
  const out = new Set<ExtraDoc>(needsStr ? ["str"] : [])
  for (const i of ids) {
    const tag = requirements[i]?.tag
    if (tag) out.add(tag)
  }
  return EXTRA_DOCS.map((d) => d.value).filter((v) => out.has(v))
}

let cache: Promise<Dataset> | null = null

function load(): Promise<Dataset> {
  cache ??= fetch("/formasi.json")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<RawDataset>
    })
    .then((raw) => {
      const rows = decodeDataset(raw).rows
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

/** The short forms people type for a province, matched by prefix in the region search. */
export const PROVINCE_ALIASES: Record<string, string[]> = {
  "11": ["nad"],
  "12": ["sumut"],
  "13": ["sumbar"],
  "16": ["sumsel"],
  "19": ["babel"],
  "21": ["kepri"],
  "31": ["dki", "jakarta"],
  "32": ["jabar"],
  "33": ["jateng"],
  "34": ["diy", "jogja", "yogya", "jogjakarta"],
  "35": ["jatim"],
  "52": ["ntb"],
  "53": ["ntt"],
  "61": ["kalbar"],
  "62": ["kalteng"],
  "63": ["kalsel"],
  "64": ["kaltim"],
  "65": ["kaltara"],
  "71": ["sulut"],
  "72": ["sulteng"],
  "73": ["sulsel"],
  "74": ["sultra"],
  "76": ["sulbar"],
  "82": ["malut"],
  "91": ["pabar"],
  "92": ["pbd"],
  "93": ["papsel"],
  "95": ["papteng"],
  "96": ["papeg"],
}

/** The provinces of an island, by id, without the Regional and "Ditentukan instansi" places. */
export function islandProvinces(data: Dataset, islandId: string) {
  const island = ISLANDS.find((i) => i.id === islandId)
  return Object.keys(data.provinces)
    .filter((id) => !SPECIAL_PLACES.includes(id) && !!island?.test(id))
    .sort((a, b) => provinceName(data, a).localeCompare(provinceName(data, b)))
}

export function inIsland(row: Formasi, islandId: string) {
  const isl = ISLANDS.find((i) => i.id === islandId)
  return !!isl && (isl.test(row.province) || row.province === isl.regional)
}

/** The document filters any list can carry: ?tanpa=str,skck skips formations asking for those, ?disabilitas=1 keeps the ones open to disability. */
export type DocScope = { skip: ExtraDoc[]; disabled: boolean }

export function docScope(query: URLSearchParams): DocScope {
  const asked = new Set(query.get("tanpa")?.split(","))
  return {
    skip: EXTRA_DOCS.map((d) => d.value).filter((v) => asked.has(v)),
    disabled: query.get("disabilitas") === "1",
  }
}

export function matchesDocs(row: Formasi, scope: DocScope) {
  if (scope.disabled && !isOpenToDisabled(row)) return false
  return !scope.skip.some((d) => row.extraDocs.includes(d))
}

export function isOpenToDisabled(row: Formasi) {
  return row.openToDisabled || row.type === "PENYANDANG DISABILITAS"
}

/**
 * What /jurusan filters on besides the major: age, one region (an island, or one province in it),
 * the special formations shown next to the general ones, and documents.
 */
export type JurusanScope = DocScope & { age: number | null; island: string | null; province: string | null; special: string[] }

/**
 * Reads ?usia=, ?wilayah=, ?provinsi=, ?khusus=, ?tanpa= and ?disabilitas=. A province sets its island,
 * so ?provinsi= works on its own. An unknown or multi-region value (from /mulai) means anywhere.
 */
export function jurusanScope(query: URLSearchParams, data: Dataset): JurusanScope {
  const age = query.get("usia")?.replace(/\D/g, "").slice(0, 2)
  const slug = query.get("provinsi")
  const found = slug ? provinceFromSlug(data, slug) : null
  const wilayah = query.get("wilayah")
  const own = found && !SPECIAL_PLACES.includes(found) ? ISLANDS.find((i) => i.test(found))?.id ?? null : null
  // A province counts on its own or with its own island. Next to another region, the region wins.
  const province = own && (wilayah == null || wilayah === own) ? found : null
  const island = province ? own : ISLANDS.find((i) => i.id === wilayah)?.id ?? null
  return {
    ...docScope(query),
    age: age ? Number(age) : null,
    island,
    province: island ? province : null,
    special: query.get("khusus")?.split(",").filter(Boolean) ?? [],
  }
}

/** A province keeps its island's Regional seats, since those can be placed in any of its provinces (same as /mulai). */
function inPlace(row: Formasi, scope: JurusanScope) {
  if (!scope.island) return true
  if (!scope.province) return inIsland(row, scope.island)
  return row.province === scope.province || row.province === ISLANDS.find((i) => i.id === scope.island)?.regional
}

/** The region in the /jurusan sentence: a province, an island, or null for anywhere. */
export function placeWord(data: Dataset, scope: Pick<JurusanScope, "island" | "province">) {
  if (scope.province) return provinceName(data, scope.province)
  return ISLANDS.find((i) => i.id === scope.island)?.label ?? null
}

export function matchesScope(row: Formasi, scope: JurusanScope) {
  return (
    matchesAge(row, scope.age) &&
    inPlace(row, scope) &&
    (row.type === "UMUM" || scope.special.includes(row.type)) &&
    matchesDocs(row, scope)
  )
}

/** The document filters in words, e.g. ["tanpa SKCK, STR", "terbuka untuk disabilitas"]. */
export function docWords(scope: DocScope) {
  const skip = EXTRA_DOCS.filter((d) => scope.skip.includes(d.value)).map((d) => d.label)
  return [skip.length > 0 && `tanpa ${skip.join(", ")}`, scope.disabled && "terbuka untuk disabilitas"].filter((w): w is string => !!w)
}

/** The scope in words, e.g. ["umur 27", "di Kalimantan", "termasuk Cumlaude"]. Empty when nothing is set. */
export function scopeWords(scope: JurusanScope, data: Dataset) {
  const place = placeWord(data, scope)
  const special = SPECIAL_TYPES.filter((t) => scope.special.includes(t.value)).map((t) => t.label)
  return [
    scope.age != null && `umur ${scope.age}`,
    place && `di ${place}`,
    special.length > 0 && `termasuk ${special.join(", ")}`,
    ...docWords(scope),
  ].filter((w): w is string => !!w)
}

/** A stable hue per string, for agency color coding. */
export function hueOf(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % 360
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
