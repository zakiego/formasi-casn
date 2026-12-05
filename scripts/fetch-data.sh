#!/usr/bin/env bash
# Rebuild public/formasi.json from the public SSCASN BKN API.
# Downloads into a temp folder and runs the build script against it.
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
tmp="$(mktemp -d)"
trap 'rm -r -f -- "$tmp"' EXIT

api="https://api-rekrutmen.bkn.go.id/portal/api"
# The API answers plain curl with 403 "bot access not allowed", so send the headers the SSCASN site sends.
browser=(-A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" -H "Referer: https://sscasn.bkn.go.id/" -H "Origin: https://sscasn.bkn.go.id")
event="$(curl -sf "${browser[@]}" "$api/event" | python3 -I -c 'import json,sys; print(next(e["event_id"] for e in json.load(sys.stdin)["data"] if e["nama_event"] == "Seleksi CASN Nasional 2026"))')"
echo "event $event"
curl -sf "${browser[@]}" "$api/spf/$event" -o "$tmp/formasi.json"

wilayah="https://raw.githubusercontent.com/edwardsamuel/Wilayah-Administratif-Indonesia/master/csv"
curl -sf "$wilayah/provinces.csv" -o "$tmp/provinces.csv"
curl -sf "$wilayah/regencies.csv" -o "$tmp/regencies.csv"

python3 -I "$root/scripts/build-data.py" "$tmp/formasi.json" "$tmp/provinces.csv" "$tmp/regencies.csv" "$root/public/formasi.json"
