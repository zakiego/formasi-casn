# Contributing

Thanks for looking. Formasi CASN is a personal project with one maintainer, so small, focused pull requests get reviewed fastest. For anything bigger than a bug fix, like a new way to browse the data, open an issue first so we can agree on the approach.

## Setup

- `src/features/`: one file per feature (map, jurusan, search, instansi, swipe deck, saved list).
- `src/components/`: the app shell, the detail panel, the map and the rows every feature shares. `src/components/ui/` holds the shadcn components on the ui-sdk base.
- `src/lib/`: the data loader, the hash router and the stores kept in the browser.
- `scripts/`: the data build, the style check and the T3 worktree scripts.

You need Node 24 and pnpm (the version in `package.json`).

```bash
pnpm install
pnpm dev      # http://localhost:5173
```

## Before you open a PR

```bash
pnpm typecheck
pnpm test
pnpm build
bash scripts/check-style.sh
```

CI runs these, plus the style check's own self-test.

## Conventions

- Commits, branches and pull requests follow [docs/style/git.md](docs/style/git.md). In short: [Conventional Commits](https://www.conventionalcommits.org) and one logical change per commit. Formasi CASN has no changelog or versioned releases, so the parts of that file about them don't apply here.
- Text follows [docs/style/writing.md](docs/style/writing.md), code follows [docs/style/code.md](docs/style/code.md), and anything visible follows [docs/style/ui.md](docs/style/ui.md). `bash scripts/check-style.sh` checks the writing rules.
- UI is built from the shadcn components in `src/components/ui/` on the ui-sdk base. Don't hand-roll a widget a component already covers.
- A visible change comes with before and after screenshots in the PR.

`AGENTS.md` has the full set of conventions.

## Security

Found a vulnerability? Don't open an issue or a pull request. Follow [SECURITY.md](SECURITY.md).

## Code of conduct

Taking part means following the [code of conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree your work is released under the [MIT License](LICENSE).
