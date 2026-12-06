import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, expect, test } from "vitest"

import type { Dataset, Formasi } from "@/lib/formasi"
import type * as Jurusan from "./jurusan"
import type * as Store from "@/lib/store"

const row = (key: number, title: string, majors: number[]): Formasi => ({
  key,
  id: `id-${key}`,
  agency: "Kementerian Kehutanan",
  title,
  majors,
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
})

const rows = [row(0, "Polisi Kehutanan Pemula", [0]), row(1, "Penyuluh Pertanian", [1])]

const data: Dataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-05",
  agencies: ["Kementerian Kehutanan"],
  titles: rows.map((r) => r.title),
  majors: ["S-1 KEHUTANAN", "S-1 ILMU PERTANIAN"],
  majorLevels: ["S-1", "S-1"],
  types: ["UMUM"],
  provinces: { "63": "Kalimantan Selatan", "51": "Bali" },
  jobdescs: [],
  requirements: [],
  rows,
  totalSeats: 2,
}

let jurusan: typeof Jurusan
let store: typeof Store

beforeAll(async () => {
  // Jurusanku starts on S-1 Ilmu Pertanian, like a visitor who picked it earlier.
  localStorage.setItem("casn:major", "1")
  store = await import("@/lib/store")
  jurusan = await import("./jurusan")
})

const heading = () => screen.getByRole("heading", { level: 1 }).textContent ?? ""
const param = () => new URLSearchParams(location.search).get("jurusan")

test("a shared link shows its major and sets Jurusanku", () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan")
  let mine: number | null = null
  function Probe() {
    mine = store.useMajor()[0]
    return null
  }
  render(
    <>
      <jurusan.JurusanFeature data={data} />
      <Probe />
    </>
  )
  expect(heading()).toContain("S-1 Kehutanan")
  expect(mine).toBe(0)
  expect(param()).toBe("s-1-kehutanan")
})

test("opening the page without a major puts Jurusanku in the URL, and a new pick updates it", () => {
  history.replaceState(null, "", "/jurusan?usia=25")
  let setMajor: (m: number | null) => void = () => {}
  function Header() {
    setMajor = store.useMajor()[1]
    return null
  }
  render(
    <>
      <jurusan.JurusanFeature data={data} />
      <Header />
    </>
  )
  expect(param()).toBe("s-1-kehutanan")
  expect(new URLSearchParams(location.search).get("usia")).toBe("25")

  // The header picker changes Jurusanku from outside the page.
  act(() => setMajor(1))
  expect(param()).toBe("s-1-ilmu-pertanian")
  expect(heading()).toContain("S-1 Ilmu Pertanian")
})

test("age, region and special types live in the URL too", () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan&usia=30&wilayah=kal&khusus=PENYANDANG%20DISABILITAS")
  render(<jurusan.JurusanFeature data={data} />)
  expect(screen.getByRole("textbox", { name: "Usia" })).toHaveProperty("value", "30")
  expect(heading()).toContain("Kalimantan")
  expect(screen.getByRole("button", { name: "Disabilitas" }).getAttribute("aria-pressed")).toBe("true")

  act(() => {
    const input = screen.getByRole("textbox", { name: "Usia" })
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
    setter.call(input, "27")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  expect(new URLSearchParams(location.search).get("usia")).toBe("27")
})

test("a region the page doesn't know falls back to anywhere instead of crashing", () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan&wilayah=kal,sul")
  render(<jurusan.JurusanFeature data={data} />)
  expect(heading()).toContain("mana saja")
})

test("picking a major fills the sentence and closes the panel", async () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan")
  const user = userEvent.setup()
  render(<jurusan.JurusanFeature data={data} />)

  await user.click(screen.getByRole("button", { name: /S-1 Kehutanan/ }))
  const panel = await screen.findByRole("dialog", { name: "Pilih jurusan" })
  // One surface: the search field and the list live in the same panel.
  expect(panel.contains(screen.getByRole("combobox", { name: "Jurusan" }))).toBe(true)

  await user.type(screen.getByRole("combobox", { name: "Jurusan" }), "tani")
  expect(screen.queryByRole("option", { name: "S-1 Kehutanan" })).toBeNull()
  await user.click(screen.getByRole("option", { name: "S-1 Ilmu Pertanian" }))

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih jurusan" })).toBeNull())
  expect(heading()).toContain("S-1 Ilmu Pertanian")
  expect(param()).toBe("s-1-ilmu-pertanian")
})

test("picking a region writes it to the URL and closes the panel", async () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan")
  const user = userEvent.setup()
  render(<jurusan.JurusanFeature data={data} />)

  await user.click(screen.getByRole("button", { name: "mana saja" }))
  await screen.findByRole("dialog", { name: "Pilih wilayah" })
  await user.click(screen.getByRole("option", { name: "Kalimantan" }))

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih wilayah" })).toBeNull())
  expect(new URLSearchParams(location.search).get("wilayah")).toBe("kal")
})

test("a province can be searched and picked, and it replaces the island in the URL", async () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan&wilayah=kal")
  const user = userEvent.setup()
  render(<jurusan.JurusanFeature data={data} />)

  await user.click(screen.getByRole("button", { name: "Kalimantan" }))
  await screen.findByRole("dialog", { name: "Pilih wilayah" })
  await user.type(screen.getByRole("combobox", { name: "Wilayah" }), "selatan")
  expect(screen.queryByRole("option", { name: "Mana saja" })).toBeNull()
  await user.click(screen.getByRole("option", { name: "Kalimantan Selatan" }))

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih wilayah" })).toBeNull())
  const q = new URLSearchParams(location.search)
  expect(q.get("provinsi")).toBe("kalimantan-selatan")
  expect(q.get("wilayah")).toBeNull()
  expect(heading()).toContain("Kalimantan Selatan")
})

test("typing a province, or its short form, and pressing Enter picks the province, not its island", async () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan")
  const user = userEvent.setup()
  render(<jurusan.JurusanFeature data={data} />)

  await user.click(screen.getByRole("button", { name: "mana saja" }))
  await screen.findByRole("dialog", { name: "Pilih wilayah" })
  await user.type(screen.getByRole("combobox", { name: "Wilayah" }), "kalsel")
  expect(screen.queryByRole("option", { name: "Kalimantan" })).toBeNull()
  await user.keyboard("{Enter}")

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih wilayah" })).toBeNull())
  expect(new URLSearchParams(location.search).get("provinsi")).toBe("kalimantan-selatan")
})

test("a province named exactly like the start of its island wins on Enter", async () => {
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan")
  const user = userEvent.setup()
  render(<jurusan.JurusanFeature data={data} />)

  await user.click(screen.getByRole("button", { name: "mana saja" }))
  await screen.findByRole("dialog", { name: "Pilih wilayah" })
  await user.type(screen.getByRole("combobox", { name: "Wilayah" }), "bali")
  expect(screen.queryByRole("option", { name: "Bali & Nusa Tenggara" })).toBeNull()
  await user.keyboard("{Enter}")

  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Pilih wilayah" })).toBeNull())
  expect(new URLSearchParams(location.search).get("provinsi")).toBe("bali")
})

test("a province lists its own seats, then its island's Regional seats in their own section", () => {
  const withRegional: Dataset = {
    ...data,
    provinces: { ...data.provinces, "R-KAL": "Regional Kalimantan" },
    rows: [...rows, { ...row(2, "Penyuluh Kehutanan", [0]), province: "R-KAL", regency: "" }],
  }
  history.replaceState(null, "", "/jurusan?jurusan=s-1-kehutanan&provinsi=kalimantan-selatan")
  render(<jurusan.JurusanFeature data={withRegional} />)

  const own = screen.getByRole("region", { name: "Kalimantan Selatan" })
  const regional = screen.getByRole("region", { name: "Regional Kalimantan" })
  expect(own.textContent).toContain("Polisi Kehutanan Pemula")
  expect(own.textContent).not.toContain("Penyuluh Kehutanan")
  expect(regional.textContent).toContain("Penyuluh Kehutanan")
  expect(regional.textContent).toContain("Bisa ditempatkan di Kalimantan Selatan")
  expect(own.compareDocumentPosition(regional) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
