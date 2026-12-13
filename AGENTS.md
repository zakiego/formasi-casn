# AGENTS.md

Formasi CASN is an unofficial finder for the Seleksi CASN Nasional 2026 formations, served at https://casn.zakiego.com (custom domain on the Cloudflare Worker `formasi-casn-2026`) (account Zakiego Lab). It's a static Vite + React app: every page reads one JSON file built from the public SSCASN BKN API. Public repo: zakiego/formasi-casn.

## Layout

```
src/
  App.tsx              routes, data gate, the global detail panel, the dev-only data fixtures toggle
  features/            one file per feature: home, map (province, kab/kota), jurusan, search, instansi, swipe, saved
  components/          app shell (nav, ⌘K jump palette, Jurusanku), formasi detail, Indonesia map, rows, major picker
  components/ui/       shadcn components on the ui-sdk base (components.json style ui-sdk-nova)
  lib/formasi.ts       data loader, types, formatting
  lib/geo.ts           province centroids and the dot map geometry (no imports, the prerender loads it)
  lib/agencies.ts      agency short names and logos (no imports)
  lib/router.ts        path router (/peta/kalimantan-selatan?f=123), query params, link interception, old #/ links
  lib/meta.ts          page titles, descriptions and slugs, shared by the app and scripts/prerender.ts
  lib/page-meta.ts     sets <title>, description, canonical and share tags as the route changes
  lib/share.ts         title, description and share card for any page and query, used by the prerender and the share server
  lib/store.ts         Jurusanku, the only-mine switch and the saved list, kept in localStorage
public/formasi.json    the dataset, built by scripts/fetch-data.sh
public/logos/          agency logos from sscasn.bkn.go.id
scripts/               the data build, the prerender, the share card drawing (og.ts), the style check and the T3 worktree scripts
worker/index.ts        the Worker in front of the assets; fills in the head for links with a query from the share server
server/index.ts        the share server at casn-og.zakiego.com, self-hosted on the Mac mini (Dockerfile, compose.yaml)
docs/style/            the shared writing, code, ui and git rules
```

## Rules

- UI is built from the shadcn components in `src/components/ui/` on the ui-sdk base. Compose with `render`, never `asChild`. Toasts use the `toast` component. Don't hand-roll a widget with `role=` when a component covers it.
- Every control has an accessible name, so `createAgent` can find it. `src/features/saved.test.tsx` is the agent test to copy.
- Light only, on the Kertas palette (warm paper, deep teal accent). Colors come from the `:root` tokens in `src/index.css`. The font is Inter Variable.
- Every feature respects Jurusanku through `useScopedRows`. A new list of formations goes through it too.
- Filters that change what a page shows live in the URL (`setParam`), so a link can be shared.
- Pages have path URLs with slugs (`/peta/<province>/<kab-kota>`, `/instansi/<agency>`). `pnpm build` runs `scripts/prerender.ts`, which writes one HTML file per page with its own title, description, canonical and a hidden summary with links, plus `sitemap.xml`, and one 1200x630 share image per page in `dist/client/og/`. A new kind of page needs a meta function in `src/lib/meta.ts`, a card in `src/lib/share.ts` and a line in the prerender script.
- Links whose query changes the page (`?f=`, `?q=`, `?jurusan=`, `?t=`) and the major pages under `/pendidikan` can't be prerendered. The Worker asks the share server for their head, and the share server draws their card on request. Drawing takes about 100 ms of CPU, past the Workers Free limit, so it runs on the Mac mini. A query param that changes what a page shows goes in `SHARE_PARAMS` in `src/lib/meta.ts`. If the share server is down, pages still load with the path's own head.
- Province comes from parsing the location text in `scripts/build-data.py`. Rows it can't place are "Ditentukan instansi", and units that span several provinces are "Regional <area>". Never guess a province.
- The site works at 320px wide with no sideways scroll.
- Code is in English. Visible copy is Indonesian.

## Commands

```bash
pnpm install
pnpm dev                          # dev server at http://localhost:5173
pnpm typecheck                    # tsc on the app config
pnpm test                         # vitest, including the ui-sdk agent test
pnpm build                        # Worker and assets in .cloudflare/output/, the assets with the prerendered pages, share images and sitemap
pnpm share:dev                    # the share server at http://127.0.0.1:3000 (PORT to change), reading the live formasi.json
bash scripts/fetch-data.sh        # refresh public/formasi.json from the SSCASN API
bash scripts/check-style.sh       # writing rules (pnpm check:style)
bash scripts/check-style.test.sh  # the style check's self-test
```

Pushing to `main` deploys through Cloudflare Workers Builds (`pnpm build`, then `cf deploy --prebuilt`). The Worker's settings live in `cloudflare.config.ts`, since the Cloudflare Vite plugin 2 no longer reads `wrangler.jsonc`. The share server deploys separately on the Mac mini with the zaki-selfhost skill (`scripts/deploy.sh casn-og`, port 4818).

In dev, add `?data=worst`, `?data=empty` or `?data=one` before the hash to load the worst-case fixtures. They never ship to production.

CI (`.github/workflows/ci.yml`) runs the app and style checks on every push and PR.

In T3, `t3.json` declares Setup Worktree, Clean Worktree, App dev, Test, Typecheck and Build. Import the actions in Settings > Projects > Actions.

## Versions and changelog

- Formasi CASN has no version, no changelog and no release tags.
- The parts of `docs/style/git.md` about the changelog and releases don't apply here. The rest of it does.

## Style

- `docs/style/writing.md`: every piece of text. `bash scripts/check-style.sh` checks it.
- `docs/style/code.md`: every code change.
- `docs/style/ui.md`: the public site's shared look.
- `docs/style/git.md`: branches, commits and pull requests.

In this repo:

- The app is the product, so there's no Next.js + Fumadocs site, no docs and no changelog.
- Visible copy is Indonesian. Everything else is English.
- It's unofficial. Never use the BKN or SSCASN name or mark as the product's own, and keep "bukan situs resmi" next to the data source.

## Skills

Repo workflows live in `.agents/skills/` (`.claude/skills` links there). Use them instead of improvising:

- `formasi-casn-pr`: checks and conventions before opening a PR against `main`.
