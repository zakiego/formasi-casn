import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { beforeAll, expect, test } from "vitest"

import type { Dataset, Formasi } from "@/lib/formasi"

const row = (key: number, title: string, regency: string, seats: number): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Badan Pusat Statistik",
  title,
  majors: [0],
  location: "Unit",
  province: "63",
  regency,
  type: "UMUM",
  seats,
  ageMin: 18,
  ageMax: 35,
  payMin: 5_000_000,
  payMax: 9_000_000,
  needsStr: false,
  jobdesc: null,
  requirements: [],
  openToDisabled: false,
  extraDocs: [],
})

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Badan Pusat Statistik"],
  titles: ["Statistisi Ahli Pertama", "Pranata Komputer"],
  majors: ["S-1 STATISTIKA"],
  majorLevels: ["S-1"],
  types: ["UMUM"],
  provinces: { "63": "Kalimantan Selatan" },
  jobdescs: [],
  requirements: [],
  rows: [row(0, "Statistisi Ahli Pertama", "Kota Banjarmasin", 12), row(1, "Pranata Komputer", "Kab. Banjar", 3)],
  totalSeats: 15,
}

let SavedFeature: (props: { data: Dataset }) => React.JSX.Element

beforeAll(async () => {
  localStorage.setItem("casn:saved", JSON.stringify(["id-0", "id-1"]))
  ;({ SavedFeature } = await import("./saved"))
})

test("an agent can pick saved formasi to compare and remove one", async () => {
  const agent = createAgent()
  render(<SavedFeature data={data} />)

  const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more")
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
  const labels = components.map((e) => e.label)
  for (const label of [
    "Bandingkan Statistisi Ahli Pertama, Kota Banjarmasin, Kalimantan Selatan",
    "Bandingkan Pranata Komputer, Kab. Banjar, Kalimantan Selatan",
    "Hapus Statistisi Ahli Pertama dari incaran",
  ])
    expect(labels, `${label} is missing`).toContain(label)

  const pick = await agent.act({
    steps: [
      { ref: "Bandingkan Statistisi", action: "toggle" },
      { ref: "Bandingkan Pranata", action: "toggle" },
    ],
  })
  expect(pick.ok, pick.error?.message).toBe(true)
  expect(screen.getByRole("table")).toBeTruthy()

  const remove = await agent.act({ steps: [{ ref: "Hapus Pranata Komputer dari incaran", action: "press" }] })
  expect(remove.ok, remove.error?.message).toBe(true)
  expect(JSON.parse(localStorage.getItem("casn:saved")!)).toEqual(["id-0"])
})
