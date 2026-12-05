import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { expect, test } from "vitest"

import type { Dataset, Formasi } from "@/lib/formasi"
import { GajiFeature, sortByPay } from "./gaji"

const row = (key: number, title: string, seats: number, payMin: number | null, payMax: number | null): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Badan Pusat Statistik",
  title,
  majors: [0],
  location: "Unit",
  province: "63",
  regency: "Kota Banjarmasin",
  type: "UMUM",
  seats,
  ageMin: 18,
  ageMax: 35,
  payMin,
  payMax,
  needsStr: false,
  jobdesc: null,
  requirements: [],
  openToDisabled: false,
  extraDocs: [],
})

const rows = [
  row(0, "Statistisi Ahli Pertama", 12, 5_000_000, 9_000_000),
  row(1, "Pranata Komputer", 3, 7_000_000, 8_000_000),
  row(2, "Analis Kebijakan", 1, null, null),
  row(3, "Dokter Ahli Pertama", 2, 6_000_000, 15_000_000),
]

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Badan Pusat Statistik"],
  titles: rows.map((r) => r.title),
  majors: ["S-1 STATISTIKA"],
  majorLevels: ["S-1"],
  types: ["UMUM"],
  provinces: { "63": "Kalimantan Selatan" },
  jobdescs: [],
  requirements: [],
  rows,
  totalSeats: 18,
}

const titles = (list: Formasi[]) => list.map((r) => r.title)

test("sortByPay orders by the chosen key and keeps rows without pay last", () => {
  expect(titles(sortByPay(rows, "maks", false))).toEqual(["Dokter Ahli Pertama", "Statistisi Ahli Pertama", "Pranata Komputer", "Analis Kebijakan"])
  expect(titles(sortByPay(rows, "awal", true))).toEqual(["Statistisi Ahli Pertama", "Dokter Ahli Pertama", "Pranata Komputer", "Analis Kebijakan"])
  expect(titles(sortByPay(rows, "kursi", false))[0]).toBe("Statistisi Ahli Pertama")
})

test("an agent can sort formasi by salary", async () => {
  history.replaceState(null, "", "/gaji")
  const agent = createAgent()
  render(<GajiFeature data={data} />)

  const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more")
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  const firstTitle = () => screen.getAllByRole("button").find((b) => b.textContent?.includes("kursi"))?.textContent ?? ""
  expect(firstTitle()).toContain("Dokter Ahli Pertama")

  const sorted = await agent.act({ steps: [{ ref: "Gaji awal", action: "toggle" }] })
  expect(sorted.ok, sorted.error?.message).toBe(true)
  expect(new URLSearchParams(location.search).get("urut")).toBe("awal")
  expect(firstTitle()).toContain("Pranata Komputer")

  const flipped = await agent.act({ steps: [{ ref: "Terendah", action: "toggle" }] })
  expect(flipped.ok, flipped.error?.message).toBe(true)
  expect(new URLSearchParams(location.search).get("arah")).toBe("naik")
  expect(firstTitle()).toContain("Statistisi Ahli Pertama")
})
