import { describe, expect, it } from "vitest"

import { decodeDataset, docScope, islandProvinces, jurusanScope, matchesDocs, matchesScope, scopeWords, type RawDataset } from "./formasi"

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
    const data = decodeDataset(raw)
    const scope = jurusanScope(new URLSearchParams("tanpa=str,skck&disabilitas=1"), data)
    expect(scopeWords(scope, data)).toEqual(["tanpa STR, SKCK", "terbuka untuk disabilitas"])
  })
})

describe("region scope", () => {
  const data = decodeDataset({
    ...raw,
    provinces: { "63": "Kalimantan Selatan", "62": "Kalimantan Tengah", "R-KAL": "Regional Kalimantan" },
    rows: [
      [0, 0, [0], "Banjarmasin", "63", "Kota Banjarmasin", 0, 1, 18, 35, null, null, 0, "kalsel"],
      [0, 0, [0], "Palangka Raya", "62", "Kota Palangka Raya", 0, 1, 18, 35, null, null, 0, "kalteng"],
      [0, 0, [0], "Regional", "R-KAL", "", 0, 1, 18, 35, null, null, 0, "regional"],
    ],
  } as unknown as RawDataset)
  const ids = (q: string) => {
    const scope = jurusanScope(new URLSearchParams(q), data)
    return data.rows.filter((r) => matchesScope(r, scope)).map((r) => r.id)
  }

  it("lists an island's provinces by name, without the Regional place", () => {
    expect(islandProvinces(data, "kal")).toEqual(["63", "62"])
  })

  it("narrows to a province and keeps its island's Regional seats", () => {
    expect(ids("provinsi=kalimantan-selatan")).toEqual(["kalsel", "regional"])
    expect(ids("wilayah=kal")).toEqual(["kalsel", "kalteng", "regional"])
  })

  it("names the province in the scope words, and ignores a Regional or unknown slug", () => {
    expect(scopeWords(jurusanScope(new URLSearchParams("provinsi=kalimantan-selatan"), data), data)).toEqual(["di Kalimantan Selatan"])
    expect(jurusanScope(new URLSearchParams("provinsi=regional-kalimantan"), data)).toMatchObject({ island: null, province: null })
    expect(jurusanScope(new URLSearchParams("provinsi=bogus&wilayah=kal"), data)).toMatchObject({ island: "kal", province: null })
    // Next to another region (an old /mulai link), the region wins over the province.
    expect(jurusanScope(new URLSearchParams("provinsi=kalimantan-selatan&wilayah=kal"), data)).toMatchObject({ island: "kal", province: "63" })
    expect(jurusanScope(new URLSearchParams("provinsi=kalimantan-selatan&wilayah=jaw"), data)).toMatchObject({ island: "jaw", province: null })
    expect(jurusanScope(new URLSearchParams("provinsi=kalimantan-selatan&wilayah=kal,sul"), data)).toMatchObject({ island: null, province: null })
  })
})
