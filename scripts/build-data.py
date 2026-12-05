"""Turn the raw BKN formation feed into a slim, dictionary-encoded dataset.

Usage: python3 -I scripts/build-data.py <raw.json> <provinces.csv> <regencies.csv> <out.json>
"""

import csv
import json
import re
import sys

raw_path, prov_path, reg_path, out_path = sys.argv[1:5]

rows = json.load(open(raw_path))["data"]

# Province list (pre-2022) plus the four new Papua provinces.
provinces = {}
for pid, name in csv.reader(open(prov_path)):
    provinces[pid] = name.title()
NEW_PAPUA = {
    "93": ("Papua Selatan", ["MERAUKE", "BOVEN DIGOEL", "MAPPI", "ASMAT"]),
    "95": ("Papua Tengah", ["NABIRE", "PUNCAK JAYA", "PANIAI", "MIMIKA", "PUNCAK", "DOGIYAI", "INTAN JAYA", "DEIYAI"]),
    "96": ("Papua Pegunungan", ["JAYAWIJAYA", "PEGUNUNGAN BINTANG", "YAHUKIMO", "TOLIKARA", "MAMBERAMO TENGAH", "YALIMO", "LANNY JAYA", "NDUGA"]),
    "92": ("Papua Barat Daya", ["SORONG", "SORONG SELATAN", "RAJA AMPAT", "TAMBRAUW", "MAYBRAT"]),
}
for pid, (name, _) in NEW_PAPUA.items():
    provinces[pid] = name
provinces["31"] = "DKI Jakarta"
provinces["34"] = "DI Yogyakarta"
provinces["21"] = "Kepulauan Riau"
provinces["19"] = "Kepulauan Bangka Belitung"
provinces["52"] = "Nusa Tenggara Barat"
provinces["53"] = "Nusa Tenggara Timur"

papua_override = {r: pid for pid, (_, regs) in NEW_PAPUA.items() for r in regs}

# keyword -> (province id, regency label or None)
keywords = {}
for rid, pid, name in csv.reader(open(reg_path)):
    is_city = name.startswith("KOTA ")
    short = re.sub(r"^(KABUPATEN|KOTA)\s+", "", name).strip()
    pid = papua_override.get(short, pid)
    label = ("Kota " if is_city else "Kab. ") + short.title()
    keywords.setdefault(short, (pid, label))
    if is_city:
        keywords[short] = (pid, label)  # a bare city name points to the city

for pid, name in provinces.items():
    keywords[name.upper()] = (pid, None)

ALIASES = {
    "JAKARTA": "31", "DKI": "31", "METRO JAYA": "31", "YOGYAKARTA": "34", "DIY": "34", "JOGJA": "34",
    "SUMUT": "12", "SUMBAR": "13", "SUMSEL": "16", "KALBAR": "61", "KALTENG": "62", "KALSEL": "63",
    "KALTIM": "64", "KALTARA": "65", "SULUT": "71", "SULTENG": "72", "SULSEL": "73", "SULTRA": "74",
    "SULBAR": "76", "JABAR": "32", "JATENG": "33", "JATIM": "35", "KEPRI": "21", "BABEL": "19",
    "MALUT": "82", "NTB": "52", "NTT": "53", "PAPUA BARAT": "91", "PABAR": "91", "ACEH": "11",
    "NAD": "11", "BANTEN": "36", "BALI": "51", "GORONTALO": "75", "BENGKULU": "17", "JAMBI": "15",
    "RIAU": "14", "LAMPUNG": "18", "MALUKU": "81", "PAPUA": "94",
}
for k, pid in ALIASES.items():
    keywords.setdefault(k, (pid, None))

# Longest keywords first so "BUTON UTARA" wins over "BUTON".
ordered = sorted(keywords, key=len, reverse=True)
pattern = re.compile(r"(?<![A-Z])(" + "|".join(re.escape(k) for k in ordered) + r")(?![A-Z])")

CENTRAL_HINTS = re.compile(r"SEKRETARIAT JENDERAL|DIREKTORAT|INSPEKTORAT|BIRO |PUSAT |BADAN |UNIT PUSAT|DEPUTI|MABES|KANTOR PUSAT")


REGIONS = [
    ("R-SUM", "Regional Sumatera", re.compile(r"WILAYAH SUMATERA")),
    ("R-KAL", "Regional Kalimantan", re.compile(r"WILAYAH KALIMANTAN")),
    ("R-SUL", "Regional Sulawesi", re.compile(r"WILAYAH SULAWESI")),
    ("R-JBN", "Regional Jawa, Bali, Nusa Tenggara", re.compile(r"WILAYAH JAWA")),
    ("R-MAP", "Regional Maluku dan Papua", re.compile(r"WILAYAH MALUKU DAN PAPUA")),
]
for rid, rname, _ in REGIONS:
    provinces[rid] = rname
provinces["X"] = "Ditentukan instansi"


def locate(text):
    """Return (province id, regency label) from the most specific segment."""
    segs = [s.strip() for s in re.split(r"\|", text.upper().replace("\t", " ")) if s.strip()]
    for seg in segs:
        for rid, _, rx in REGIONS:
            if rx.search(seg):
                return (rid, None)
    for seg in reversed(segs):
        seg_clean = re.sub(r"\bKAB\.?\s+", "", seg)
        m = pattern.search(seg_clean)
        if m:
            return keywords[m.group(1)]
    return ("X", None)  # placement is set by the agency


def split_majors(text):
    out, depth, cur = [], 0, ""
    for ch in text or "":
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        if ch in "|/" and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [re.sub(r"\s+", " ", s.strip().upper()) for s in out if s.strip()]


def level_of(major):
    head = major.split(" ")[0]
    for lv in ["SLTA", "SMA", "SMK", "D-III", "D-IV", "S-1", "S-2", "S-3", "PROFESI", "SPESIALIS"]:
        if head.startswith(lv):
            return {"SMA": "SLTA", "SMK": "SLTA"}.get(lv, lv)
    if major.startswith("PROFESI") or "PROFESI" in head:
        return "PROFESI"
    return "LAINNYA"


def short_location(text):
    segs = [s.strip() for s in text.replace("\t", " ").split("|") if s.strip()]
    tail = segs[-2:] if len(segs) > 2 else segs[1:] or segs
    return " · ".join(re.sub(r"\s+", " ", s) for s in tail)


agency_ix, title_ix, major_ix, type_ix = {}, {}, {}, {}


def ix(table, key):
    if key not in table:
        table[key] = len(table)
    return table[key]


out_rows = []
unknown = 0
for r in rows:
    pid, reg = locate(r["lokasi_formasi"])
    if pid == "X":
        unknown += 1
    majors = split_majors(r.get("nama_pendidikan"))
    out_rows.append([
        ix(agency_ix, r["instansi"]),
        ix(title_ix, r["nama_jabatan"].strip()),
        [ix(major_ix, m) for m in majors],
        short_location(r["lokasi_formasi"]),
        pid or "",
        reg or "",
        ix(type_ix, r["jenis_formasi"]),
        int(r["jumlah"]),
        r.get("usia_min"),
        r.get("usia_max"),
        r.get("penghasilan_min"),
        r.get("penghasilan_max"),
        1 if str(r.get("is_butuh_str")) == "1" else 0,
        r["id"][:13],
    ])

majors_list = [None] * len(major_ix)
for k, v in major_ix.items():
    majors_list[v] = k

data = {
    "event": "Seleksi CASN Nasional 2026",
    "fetchedAt": "2026-12-05",
    "fields": ["agency", "title", "majors", "location", "province", "regency", "type", "seats",
               "ageMin", "ageMax", "payMin", "payMax", "needsStr", "id"],
    "agencies": sorted(agency_ix, key=agency_ix.get),
    "titles": sorted(title_ix, key=title_ix.get),
    "majors": majors_list,
    "majorLevels": [level_of(m) for m in majors_list],
    "types": sorted(type_ix, key=type_ix.get),
    "provinces": provinces,
    "rows": out_rows,
}
json.dump(data, open(out_path, "w"), ensure_ascii=False, separators=(",", ":"))
print(f"rows={len(out_rows)} unknown_province={unknown} majors={len(majors_list)} titles={len(title_ix)}")
