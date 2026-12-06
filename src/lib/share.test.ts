import { expect, test } from "vitest"

import type { Dataset, Formasi } from "./formasi"
import { shareQuery } from "./meta"
import { parse } from "./router"
import { shareFor } from "./share"

const row = (key: number, province: string, ageMax: number, type = "UMUM"): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Kementerian Kehutanan",
  title: "Penyuluh Pertanian",
  majors: [0],
  location: "Unit",
  province,
  regency: "",
  type,
  seats: 10,
  ageMin: 18,
  ageMax,
  payMin: null,
  payMax: null,
  needsStr: false,
  jobdesc: null,
  requirements: [],
  openToDisabled: false,
  extraDocs: [],
})

// Kalimantan Selatan for 35, Jawa Barat for 35, Kalimantan Selatan for 25, and one Cumlaude row.
const rows = [row(0, "63", 35), row(1, "32", 35), row(2, "63", 25), row(3, "63", 35, "LULUSAN TERBAIK")]

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Kementerian Kehutanan"],
  titles: ["Penyuluh Pertanian"],
  majors: ["S-1 ILMU PERTANIAN"],
  majorLevels: ["S-1"],
  types: ["UMUM", "LULUSAN TERBAIK"],
  provinces: { "63": "Kalimantan Selatan", "32": "Jawa Barat" },
  jobdescs: [],
  requirements: [],
  rows,
  totalSeats: 40,
}

test("a jurusan link with age and region counts only what it shows, and says so", () => {
  const share = shareFor(data, parse("/jurusan?jurusan=s-1-ilmu-pertanian&usia=27&wilayah=kal"))
  expect(share.card.kicker).toBe("Umur 27, di Kalimantan")
  expect(share.card.title).toBe("S-1 Ilmu Pertanian")
  expect(share.card.stat?.value).toBe("10")
  expect(share.title).toContain("S-1 Ilmu Pertanian, umur 27, di Kalimantan (10 Kursi)")
})

test("special types add their rows to the count", () => {
  const share = shareFor(data, parse("/jurusan?jurusan=s-1-ilmu-pertanian&khusus=LULUSAN%20TERBAIK"))
  expect(share.card.kicker).toBe("Termasuk Cumlaude")
  expect(share.card.stat?.value).toBe("40")
})

test("a jurusan link without filters keeps the plain card", () => {
  const share = shareFor(data, parse("/jurusan?jurusan=s-1-ilmu-pertanian"))
  expect(share.card.kicker).toBe("Formasi untuk jurusan")
  expect(share.card.stat?.value).toBe("30")
})

test("the filters go into the share query, the sort order doesn't", () => {
  const q = new URLSearchParams("urut=gaji&wilayah=kal&usia=27&jurusan=s-1-ilmu-pertanian")
  expect(shareQuery("/jurusan", q)).toBe("jurusan=s-1-ilmu-pertanian&usia=27&wilayah=kal")
})

test("a province link names the province on the card and keeps it in the share query", () => {
  const q = new URLSearchParams("jurusan=s-1-ilmu-pertanian&provinsi=kalimantan-selatan&urut=gaji")
  expect(shareQuery("/jurusan", q)).toBe("jurusan=s-1-ilmu-pertanian&provinsi=kalimantan-selatan")
  expect(shareFor(data, parse(`/jurusan?${q}`)).card.kicker).toBe("Di Kalimantan Selatan")
})
