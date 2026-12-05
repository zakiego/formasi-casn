import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeAll, expect, test } from "vitest"

import type { Dataset, Formasi } from "@/lib/formasi"
import type * as Onboarding from "./onboarding"

const row = (
  key: number,
  title: string,
  o: Partial<Formasi> = {}
): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Badan Pusat Statistik",
  title,
  majors: [0],
  location: "Unit",
  province: "63",
  regency: "Kota Banjarmasin",
  type: "UMUM",
  seats: 1,
  ageMin: 18,
  ageMax: 35,
  payMin: 5_000_000,
  payMax: 8_000_000,
  needsStr: false,
  jobdesc: null,
  requirements: [],
  openToDisabled: false,
  extraDocs: [],
  ...o,
})

const rows = [
  row(0, "Statistisi Ahli Pertama", { seats: 40, payMax: 9_000_000 }),
  row(1, "Dokter Ahli Pertama", {
    seats: 2,
    payMax: 18_000_000,
    agency: "Kementerian Kesehatan",
  }),
  row(2, "Pranata Komputer", {
    seats: 5,
    province: "32",
    regency: "Kota Bandung",
  }),
  row(3, "Analis Kebijakan", { ageMax: 30 }),
  row(4, "Penyuluh Pertanian", { majors: [1], seats: 90 }),
  row(5, "Arsiparis", { type: "PENYANDANG DISABILITAS", seats: 3 }),
  row(6, "Pengelola Arsip", {
    seats: 60,
    payMin: 2_000_000,
    payMax: 3_000_000,
  }),
]

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Badan Pusat Statistik", "Kementerian Kesehatan"],
  titles: rows.map((r) => r.title),
  majors: ["S-1 STATISTIKA", "S-1 AGRONOMI"],
  majorLevels: ["S-1", "S-1"],
  types: ["UMUM", "PENYANDANG DISABILITAS"],
  provinces: { "63": "Kalimantan Selatan", "32": "Jawa Barat" },
  jobdescs: [],
  requirements: [],
  rows,
  totalSeats: rows.reduce((s, r) => s + r.seats, 0),
}

const titles = (list: Formasi[]) => list.map((r) => r.title)

let mod: typeof Onboarding

beforeAll(async () => {
  localStorage.setItem("casn:major", "0")
  localStorage.removeItem("casn:profile")
  mod = await import("./onboarding")
})

test("eligibleRows keeps the major, age, region and opted-in special types", () => {
  const all = { age: "", islands: [], provinces: [], special: [] }
  expect(titles(mod.eligibleRows(data, 0, all))).toEqual([
    "Statistisi Ahli Pertama",
    "Dokter Ahli Pertama",
    "Pranata Komputer",
    "Analis Kebijakan",
    "Pengelola Arsip",
  ])
  expect(
    titles(mod.eligibleRows(data, 0, { ...all, age: "33", islands: ["kal"] }))
  ).toEqual([
    "Statistisi Ahli Pertama",
    "Dokter Ahli Pertama",
    "Pengelola Arsip",
  ])
  expect(
    titles(
      mod.eligibleRows(data, 0, { ...all, special: ["PENYANDANG DISABILITAS"] })
    )
  ).toContain("Arsiparis")
})

test("topPicks adds most seats and highest pay only when they beat the best match", () => {
  const ranked = mod.rankRows(
    mod.eligibleRows(data, 0, { age: "", islands: [], provinces: [], special: [] })
  )
  expect(ranked[0].title).toBe("Statistisi Ahli Pertama")
  expect(mod.topPicks(ranked).map((p) => [p.label, p.row.title])).toEqual([
    ["Paling cocok", "Statistisi Ahli Pertama"],
    ["Kursi terbanyak", "Pengelola Arsip"],
    ["Gaji tertinggi", "Dokter Ahli Pertama"],
  ])
  expect(
    mod.topPicks(ranked.filter((r) => r.key !== 6)).map((p) => p.label)
  ).toEqual(["Paling cocok", "Gaji tertinggi"])
})

test("a shared link names the major by slug", () => {
  expect(
    mod.majorFromQuery(data, new URLSearchParams("jurusan=s-1-agronomi"))
  ).toBe(1)
  expect(
    mod.majorFromQuery(data, new URLSearchParams("jurusan=s-9-sihir"))
  ).toBeNull()
})

test("profileFromQuery drops values it doesn't know", () => {
  expect(
    mod.profileFromQuery(
      data,
      new URLSearchParams(
        "usia=27x&wilayah=kal,mars&provinsi=kalimantan-selatan,jawa-barat,atlantis&khusus=PUTRA%2FPUTRI%20PAPUA,X"
      )
    )
  ).toEqual({
    age: "27",
    islands: ["kal"],
    // Jawa Barat is dropped: Jawa wasn't picked.
    provinces: ["63"],
    special: ["PUTRA/PUTRI PAPUA"],
  })
})

test("picking a province narrows its island but keeps the Regional seats", () => {
  const kal: Dataset = {
    ...data,
    provinces: { "63": "Kalimantan Selatan", "62": "Kalimantan Tengah", "R-KAL": "Regional Kalimantan" },
    rows: [
      row(0, "Di Kalsel", { province: "63" }),
      row(1, "Di Kalteng", { province: "62" }),
      row(2, "Regional", { province: "R-KAL" }),
    ],
  }
  expect(mod.islandProvinces(kal, "kal")).toEqual(["63", "62"])
  const p = { age: "", islands: ["kal"], provinces: ["63"], special: [] }
  expect(titles(mod.eligibleRows(kal, 0, p))).toEqual(["Di Kalsel", "Regional"])
  expect(titles(mod.eligibleRows(kal, 0, { ...p, provinces: [] }))).toEqual(["Di Kalsel", "Di Kalteng", "Regional"])
})

test("an agent can answer the questions and land on recommendations", async () => {
  history.replaceState(null, "", "/mulai")
  const agent = createAgent()
  const { rerender } = render(
    <mod.OnboardingFeature data={data} segments={["mulai"]} />
  )

  const components = agent
    .snapshot()
    .filter((e) => !e.offPage && e.component !== "more")
  for (const entry of components)
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`
    ).toBeTruthy()
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Kamu lulusan apa?"
  )

  const answered = await agent.act({
    steps: [
      { ref: "Lanjut", action: "press" },
      { ref: "Usia", action: "setValue", args: ["33"] },
      { ref: "Lanjut", action: "press" },
      { ref: "Kalimantan", action: "toggle" },
      { ref: "Lanjut", action: "press" },
      { ref: "Lihat rekomendasi", action: "press" },
    ],
  })
  expect(answered.ok, answered.error?.message).toBe(true)
  expect(location.pathname).toBe("/mulai/hasil")
  expect(new URLSearchParams(location.search).get("jurusan")).toBe(
    "s-1-statistika"
  )
  expect(new URLSearchParams(location.search).get("usia")).toBe("33")
  expect(new URLSearchParams(location.search).get("wilayah")).toBe("kal")
  expect(JSON.parse(localStorage.getItem("casn:profile")!)).toEqual({
    age: "33",
    islands: ["kal"],
    provinces: [],
    special: [],
  })

  rerender(<mod.OnboardingFeature data={data} segments={["mulai", "hasil"]} />)
  expect(screen.getByText("Statistisi Ahli Pertama")).toBeTruthy()
  expect(screen.queryByText("Pranata Komputer")).toBeNull()
  expect(screen.queryByText("Analis Kebijakan")).toBeNull()
})

test("an agent can sort the results, and every control has a name", async () => {
  history.replaceState(null, "", "/mulai/hasil?jurusan=s-1-statistika")
  const agent = createAgent()
  render(<mod.OnboardingFeature data={data} segments={["mulai", "hasil"]} />)

  const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more")
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  expect(screen.getByRole("link", { name: "Ubah profil" }).getAttribute("href")).toBe("/mulai?jurusan=s-1-statistika")

  const sorted = await agent.act({ steps: [{ ref: "Gaji", action: "toggle" }] })
  expect(sorted.ok, sorted.error?.message).toBe(true)
  expect(new URLSearchParams(location.search).get("urut")).toBe("gaji")
})

test("the instansi filter narrows the results and lives in the URL", () => {
  history.replaceState(null, "", "/mulai/hasil?jurusan=s-1-statistika&instansi=kementerian-kesehatan")
  render(<mod.OnboardingFeature data={data} segments={["mulai", "hasil"]} />)
  expect(screen.getByRole("combobox", { name: "Instansi" }).textContent).toContain("Kemenkes · 2 kursi")
  expect(screen.getByRole("heading", { level: 2, name: "2 kursi · 1 formasi" })).toBeTruthy()
})

test("an unknown instansi in the URL shows every agency", () => {
  history.replaceState(null, "", "/mulai/hasil?jurusan=s-1-statistika&instansi=tidak-ada")
  render(<mod.OnboardingFeature data={data} segments={["mulai", "hasil"]} />)
  expect(screen.getByRole("combobox", { name: "Instansi" }).textContent).toContain("Semua instansi")
})

test("a profile nothing matches says so", () => {
  history.replaceState(null, "", "/mulai/hasil?jurusan=s-1-agronomi&usia=99")
  render(<mod.OnboardingFeature data={data} segments={["mulai", "hasil"]} />)
  expect(screen.getByText("Belum ada yang cocok")).toBeTruthy()
})
