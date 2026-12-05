import { describe, expect, it } from "vitest"

import { decodeDataset, docScope, jurusanScope, matchesDocs, scopeWords, type RawDataset } from "./formasi"

const raw: RawDataset = {
  event: "Seleksi CASN Nasional 2026",
  fetchedAt: "2026-12-06",
  agencies: ["Kementerian Kelautan dan Perikanan"],
  titles: ["Nakhoda Kapal Perikanan"],
  majors: ["D-III NAUTIKA"],
  majorLevels: ["D-III"],
  types: ["UMUM"],
  provinces: { "63": "Kalimantan Selatan" },
  jobdescs: ["Memimpin pelayaran kapal pengawas perikanan."],
  requirements: [
    { text: "Pas Foto", mandatory: true, tag: null },
    { text: "Sertifikat ANKAPIN (Minimal ANKAPIN II)", mandatory: true, tag: "keahlian" },
    { text: "SKCK", mandatory: true, tag: "skck" },
  ],
  rows: [
    [0, 0, [0], "Banjarmasin", "63", "Kota Banjarmasin", 0, 2, 18, 35, 5_000_000, 7_000_000, 1, "a", 0, [0, 1], 1],
    [0, 0, [0], "Banjarmasin", "63", "Kota Banjarmasin", 0, 1, 18, 35, 5_000_000, 7_000_000, 0, "b", null, [0, 2], 0],
  ],
}

describe("decodeDataset", () => {
  it("reads the job description, documents and the disability flag", () => {
    const [a, b] = decodeDataset(raw).rows
    expect(a).toMatchObject({ jobdesc: 0, requirements: [0, 1], openToDisabled: true, extraDocs: ["str", "keahlian"] })
    expect(b).toMatchObject({ jobdesc: null, openToDisabled: false, extraDocs: ["skck"] })
  })

  it("accepts rows from before the new fields", () => {
    const old = { ...raw, rows: raw.rows.map((r) => r.slice(0, 14)) } as unknown as RawDataset
    expect(decodeDataset(old).rows[0]).toMatchObject({ jobdesc: null, requirements: [], openToDisabled: false, extraDocs: ["str"] })
  })
})

describe("document filters", () => {
  const rows = decodeDataset(raw).rows

  it("skips formations that ask for a skipped document", () => {
    const scope = docScope(new URLSearchParams("tanpa=skck,bogus"))
    expect(scope.skip).toEqual(["skck"])
    expect(rows.filter((r) => matchesDocs(r, scope)).map((r) => r.id)).toEqual(["a"])
  })

  it("keeps only formations open to disability", () => {
    const scope = docScope(new URLSearchParams("disabilitas=1"))
    expect(rows.filter((r) => matchesDocs(r, scope)).map((r) => r.id)).toEqual(["a"])
  })

  it("names the filters in the scope words", () => {
    const scope = jurusanScope(new URLSearchParams("tanpa=str,skck&disabilitas=1"))
    expect(scopeWords(scope)).toEqual(["tanpa STR, SKCK", "terbuka untuk disabilitas"])
  })
})
