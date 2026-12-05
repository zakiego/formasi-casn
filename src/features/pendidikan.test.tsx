import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeAll, expect, test } from "vitest"

import type { Dataset, Formasi } from "@/lib/formasi"

const row = (key: number, title: string, majors: number[], seats: number): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Kementerian Kehutanan",
  title,
  majors,
  location: "Balai",
  province: "R-MAP",
  regency: "",
  type: "UMUM",
  seats,
  ageMin: 18,
  ageMax: 35,
  payMin: 2_200_000,
  payMax: 6_000_000,
  needsStr: false,
  jobdesc: null,
  requirements: [],
  openToDisabled: false,
  extraDocs: [],
})

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Kementerian Kehutanan"],
  titles: ["Polisi Kehutanan Pemula", "Penyuluh Kehutanan"],
  majors: ["SLTA SEDERAJAT", "SMK KEHUTANAN", "S-1 KEHUTANAN"],
  majorLevels: ["SLTA", "SLTA", "S-1"],
  types: ["UMUM"],
  provinces: { "R-MAP": "Regional Maluku dan Papua" },
  jobdescs: [],
  requirements: [],
  rows: [row(0, "Polisi Kehutanan Pemula", [0, 1], 12), row(1, "Penyuluh Kehutanan", [2], 3)],
  totalSeats: 15,
}

let PendidikanFeature: (props: { data: Dataset; segments: string[] }) => React.JSX.Element

beforeAll(async () => {
  localStorage.removeItem("casn:major")
  ;({ PendidikanFeature } = await import("./pendidikan"))
})

test("a major page lists its formations, goes back or up a level, and can become Jurusanku", async () => {
  const agent = createAgent()
  render(<PendidikanFeature data={data} segments={["pendidikan", "slta", "smk-kehutanan"]} />)

  const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more")
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  const labels = components.map((e) => e.label)
  for (const label of ["Kembali", "Naik ke SLTA", "Jadikan Jurusanku"]) expect(labels, `${label} is missing`).toContain(label)

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("SMK Kehutanan")
  expect(screen.getByRole("link", { name: "Naik ke SLTA" }).getAttribute("href")).toBe("/pendidikan/slta")
  expect(screen.queryByText("Penyuluh Kehutanan")).toBeNull()

  const pick = await agent.act({ steps: [{ ref: "Jadikan Jurusanku", action: "press" }] })
  expect(pick.ok, pick.error?.message).toBe(true)
  expect(JSON.parse(localStorage.getItem("casn:major")!)).toBe(1)
})

test("a level page links each major to its own page", () => {
  render(<PendidikanFeature data={data} segments={["pendidikan", "slta"]} />)
  expect(screen.getByRole("link", { name: /SMK Kehutanan/ }).getAttribute("href")).toBe("/pendidikan/slta/smk-kehutanan")
  expect(screen.getByRole("link", { name: "Naik ke Semua jenjang" }).getAttribute("href")).toBe("/pendidikan")
  expect(screen.queryByText("S-1 Kehutanan")).toBeNull()
})
