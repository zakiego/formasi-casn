# Formasi CASN

An unofficial finder for the Seleksi CASN Nasional 2026 formations: 21,429 formations and 132,498 seats from the public SSCASN BKN data, browsable by map, jurusan, search or agency.

[Website](https://casn.zakiego.com)

> [!NOTE]
> Formasi CASN is experimental and unofficial. The data comes from the public SSCASN BKN API and can lag behind it. Always check the formation on [sscasn.bkn.go.id](https://sscasn.bkn.go.id) before you apply.

![Formasi CASN home page with the seat map of Indonesia](public/og.png)

Registration closes on 21 December 2026, and the official list only filters one field at a time. Formasi CASN puts the same data on a map, drills down from province to kab/kota to the formation, and checks which formations accept your jurusan.

## Features

- Map: tap a province, then a kab/kota, then a formation. Each level shows seats, pay and agencies.
- Jurusan: fill in "Aku lulusan ___, umur ___, siap kerja di ___" and see where your major has openings.
- Search: type "s1 akuntansi jawa barat" and the place and level are picked out for you.
- Instansi: a treemap of seats by agency, then by job title.
- Geser: swipe through formations to build a shortlist.
- Incaran: your saved formations, compared side by side.
- Jurusanku and ⌘K: set your major once and every feature follows it, or jump straight to any place, job title or agency.

## How it works

`scripts/fetch-data.sh` downloads the formation list from the SSCASN API, plus a public list of provinces and regencies. `scripts/build-data.py` works out the province and kab/kota from each formation's location text, drops the long requirement texts, and writes one compact `public/formasi.json` (about 540 KB gzipped). The build prerenders one page per province, kab/kota and agency with its own title and description, so each one can be found in search. The app loads the data file once and does everything else in the browser. Saved formations and Jurusanku stay in your browser's storage.

## Quick start

```bash
pnpm install
pnpm dev
```

## Configuration

None. The data file is committed, so the app runs as is.

## Deployment

Pushing to `main` deploys through Cloudflare Workers Builds, which runs `pnpm build` and then `cf deploy --prebuilt`. `cloudflare.config.ts` serves the built site as static assets from a Cloudflare Worker at casn.zakiego.com.

## Development

See [AGENTS.md](AGENTS.md) for the layout, rules and commands, and [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Contributing

Bug reports and small fixes are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup and the conventions, and the [code of conduct](CODE_OF_CONDUCT.md) applies. Report a vulnerability privately, the way [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE)
