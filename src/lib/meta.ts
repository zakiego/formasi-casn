// Page titles, descriptions and URL slugs. No imports, so the prerender script
// (plain Node with type stripping) can load it as well as the app.

export const SITE = "Formasi CASN 2026"
export const ORIGIN = "https://casn.zakiego.com"

export type PageMeta = { title: string; description: string; path: string; noindex?: boolean }

export type Totals = { seats: number; formasi: number; agencies: number }

const nf = new Intl.NumberFormat("id-ID")
const n = (v: number) => nf.format(v)

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " dan ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

const withSite = (title: string) => `${title} · ${SITE}`

/** The share image scripts/prerender.ts draws for a page path. */
export function ogImagePath(path: string) {
  return `/og${path === "/" ? "/index" : path}.png`
}

/** Draws share cards for links with a query, which can't be built ahead (server/index.ts). */
export const OG_ORIGIN = "https://casn-og.zakiego.com"

// Query params that change what a page shows. Sort order and the dev fixtures don't.
const SHARE_PARAMS: Record<string, string[]> = { cari: ["q"], jurusan: ["jurusan", "usia", "wilayah", "provinsi", "khusus", "tanpa", "disabilitas"], instansi: ["t"] }

/** The part of a query that gets its own share card, in a fixed order so caches line up. "" when none. */
export function shareQuery(path: string, query: URLSearchParams) {
  const out = new URLSearchParams()
  const f = query.get("f")
  if (f && /^\d+$/.test(f)) {
    out.set("f", f)
    return out.toString()
  }
  for (const key of SHARE_PARAMS[path.split("/")[1] ?? ""] ?? []) {
    const value = query.get(key)?.trim()
    if (value) out.set(key, value.slice(0, 200))
  }
  return out.toString()
}

/** Pages the prerender skips (one per major, about 3,000), so the share server draws their card. */
export const isDrawnPage = (path: string) => /^\/pendidikan\/[^/]+\/[^/]+$/.test(path)

/** True when the page head and image come from the share server instead of the prebuilt files. */
export const needsShareServer = (path: string, query: URLSearchParams) => isDrawnPage(path) || shareQuery(path, query) !== ""

/** The share image for a page: the prebuilt one, or a drawn one when the query changes the page. */
export function shareImageUrl(path: string, query: URLSearchParams) {
  if (!needsShareServer(path, query)) return ORIGIN + ogImagePath(path)
  const q = shareQuery(path, query)
  return `${OG_ORIGIN}${ogImagePath(path)}${q ? `?${q}` : ""}`
}

/** The title without the site name, for image alt text and the page summary. */
export const bareTitle = (title: string) => title.replace(` · ${SITE}`, "")

export function homeMeta(t: Totals): PageMeta {
  return {
    path: "/",
    title: `Formasi CPNS 2026: ${n(t.seats)} Kursi per Provinsi, Kab/Kota dan Jurusan`,
    description: `Cari ${n(t.formasi)} formasi Seleksi CASN Nasional 2026 dari ${t.agencies} instansi. Telusuri lewat peta sampai kab/kota, cek jurusanmu, atau cari jabatan. Bukan situs resmi.`,
  }
}

export function mapMeta(t: Totals, provinces: number): PageMeta {
  return {
    path: "/peta",
    title: withSite("Peta Formasi CPNS 2026 per Provinsi"),
    description: `${n(t.seats)} kursi CASN 2026 di ${provinces} provinsi. Pilih provinsi untuk melihat formasi per kab/kota, gaji dan syarat jurusan.`,
  }
}

export function provinceMeta(name: string, slug: string, t: Totals, regencies: number): PageMeta {
  return {
    path: `/peta/${slug}`,
    title: withSite(`Formasi CPNS 2026 ${name} (${n(t.seats)} Kursi)`),
    description: `${n(t.formasi)} formasi dan ${n(t.seats)} kursi CASN 2026 di ${name} dari ${t.agencies} instansi${regencies ? `, tersebar di ${regencies} kab/kota` : ""}. Lihat jabatan, gaji, usia dan syarat jurusan.`,
  }
}

export function regencyMeta(name: string, province: string, path: string, t: Totals): PageMeta {
  return {
    path,
    title: withSite(`Formasi CPNS 2026 ${name}, ${province} (${n(t.seats)} Kursi)`),
    description: `${n(t.formasi)} formasi dan ${n(t.seats)} kursi CASN 2026 di ${name}, ${province}, dari ${t.agencies} instansi. Lihat jabatan, unit kerja, gaji dan syarat jurusan.`,
  }
}

export function agencyListMeta(t: Totals): PageMeta {
  return {
    path: "/instansi",
    title: withSite("Formasi CPNS 2026 per Instansi"),
    description: `${n(t.seats)} kursi CASN 2026 dari ${t.agencies} instansi pusat, dari Kemenhut sampai Mahkamah Agung. Pilih instansi untuk melihat jabatan dan kursinya.`,
  }
}

export function agencyMeta(name: string, slug: string, t: Totals, titles: number): PageMeta {
  return {
    path: `/instansi/${slug}`,
    title: withSite(`Formasi CPNS 2026 ${name} (${n(t.seats)} Kursi)`),
    description: `${n(t.formasi)} formasi dan ${n(t.seats)} kursi CASN 2026 di ${name}, untuk ${titles} jabatan. Lihat penempatan, gaji dan syarat jurusan.`,
  }
}

/** `scope` is the age, region and special types in words, e.g. ["umur 27", "di Kalimantan"]. */
export function jurusanMeta(major?: string, t?: Totals, scope: string[] = []): PageMeta {
  if (major && t && scope.length)
    return {
      path: "/jurusan",
      title: withSite(`Formasi CPNS 2026 untuk ${major}, ${scope.join(", ")} (${n(t.seats)} Kursi)`),
      description: `${n(t.formasi)} formasi CASN 2026 menerima ${major}, ${scope.join(", ")}. Lihat sebarannya per provinsi, gaji dan usia maksimal.`,
    }
  if (major && t)
    return {
      path: "/jurusan",
      title: withSite(`Formasi CPNS 2026 untuk ${major} (${n(t.seats)} Kursi)`),
      description: `${n(t.formasi)} formasi CASN 2026 menerima ${major}. Lihat sebarannya per provinsi, gaji dan usia maksimal.`,
    }
  return {
    path: "/jurusan",
    title: withSite("Cek Formasi CPNS 2026 Sesuai Jurusan"),
    description: "Isi jurusan, usia dan wilayah, lalu lihat formasi CASN 2026 yang bisa kamu lamar beserta jumlah kursinya.",
  }
}

export function educationMeta(t: Totals): PageMeta {
  return {
    path: "/pendidikan",
    title: withSite("Formasi CPNS 2026 per Jenjang Pendidikan"),
    description: `${n(t.seats)} kursi CASN 2026 per jenjang, dari SLTA sampai S-3. Pilih jenjang, lalu jurusan, untuk melihat formasi yang menerimanya.`,
  }
}

export function levelMeta(level: string, path: string, t: Totals): PageMeta {
  return {
    path,
    title: withSite(`Formasi CPNS 2026 Lulusan ${level} (${n(t.seats)} Kursi)`),
    description: `${n(t.formasi)} formasi dan ${n(t.seats)} kursi CASN 2026 untuk lulusan ${level}. Pilih jurusan untuk melihat jabatan, penempatan dan gaji.`,
  }
}

export function majorMeta(major: string, path: string, t: Totals): PageMeta {
  return {
    path,
    title: withSite(`Formasi CPNS 2026 untuk ${major} (${n(t.seats)} Kursi)`),
    description: `${n(t.formasi)} formasi CASN 2026 dari ${t.agencies} instansi menerima ${major}. Lihat penempatan, gaji dan usia maksimal.`,
  }
}

export function searchMeta(q?: string, count?: number): PageMeta {
  if (q)
    return {
      path: "/cari",
      title: withSite(`Formasi CPNS 2026 “${q}”`),
      description: count == null ? `Formasi CASN 2026 yang cocok dengan “${q}”.` : `${n(count)} formasi CASN 2026 cocok dengan “${q}”.`,
    }
  return {
    path: "/cari",
    title: withSite("Cari Formasi CPNS 2026"),
    description: "Cari formasi CASN 2026 dengan jabatan, jurusan, jenjang atau kota, misalnya “s1 akuntansi jawa barat”.",
  }
}

export const gajiMeta = (): PageMeta => ({
  path: "/gaji",
  title: withSite("Gaji Formasi CPNS 2026 dari Tertinggi"),
  description: "Urutkan formasi CASN 2026 menurut gaji maksimal, gaji awal atau jumlah kursi. Lihat jabatan dan instansi dengan penghasilan tertinggi.",
})

export const onboardingMeta = (): PageMeta => ({
  path: "/mulai",
  title: withSite("Rekomendasi Formasi CPNS 2026 Sesuai Profilmu"),
  description: "Jawab 4 pertanyaan (jurusan, usia, wilayah, formasi khusus), lalu lihat formasi CASN 2026 yang paling cocok untukmu.",
})

export const recommendationMeta = (): PageMeta => ({
  path: "/mulai/hasil",
  title: withSite("Formasi untukmu"),
  description: "Formasi CASN 2026 yang cocok dengan jurusan, usia dan wilayah pilihanmu, diurutkan dari yang paling cocok.",
  noindex: true,
})

export const swipeMeta = (): PageMeta => ({
  path: "/geser",
  title: withSite("Geser Formasi CPNS 2026"),
  description: "Geser kartu formasi CASN 2026: kanan untuk simpan, kiri untuk lewati, lalu bandingkan pilihanmu.",
})

export const savedMeta = (): PageMeta => ({
  path: "/incaran",
  title: withSite("Formasi Incaran"),
  description: "Formasi CASN 2026 yang kamu simpan, dibandingkan berdampingan.",
  noindex: true,
})

export function formasiTitle(title: string, agency: string, place: string) {
  return withSite(`${title}, ${agency} · ${place}`)
}
