---
name: formasi-casn-pr
description: Open a pull request in zakiego/formasi-casn the repo's way. Branches from origin/main, runs the checks, and opens a draft PR against main with a TL;DR-first body. Use when asked to "open a PR", "create a PR", "ship this", or "/pd" in the formasi-casn repo. Overrides the generic github-create-pr skill here.
---

# Formasi CASN PR

## Before pushing

1. The branch is based on `origin/main`, and the PR targets `main`.
2. Commits are Conventional Commits, one logical change each, with the build passing at every commit (`docs/style/git.md`). Scopes in use: `map`, `jurusan`, `search`, `instansi`, `swipe`, `saved`, `shell`, `data`, `ui`, `ci`. Formasi CASN has no changelog or versioned releases, so skip those parts of `git.md`.
3. Run the checks:
   ```bash
   pnpm typecheck
   pnpm test
   pnpm build
   bash scripts/check-style.sh
   ```
4. Visible change? You have before and after screenshots, at phone width too.
5. Data change? `public/formasi.json` was rebuilt with `bash scripts/fetch-data.sh`, not edited by hand.
- No em dashes in code, comments, docs or the PR. English everywhere except Indonesian UI copy.

## Open it

- Draft, assigned to `zakiego`, labels picked from `gh label list`.
- Body through `--body-file`, never inline. No session links.
- Title is the main commit's subject, Conventional Commits style.

```bash
gh pr create --draft --base main --assignee zakiego --label <label> --title "<type(scope): subject>" --body-file /tmp/formasi-casn-pr.md
```

Body shape (one line per paragraph, GitHub reflows them):

```md
TL;DR: <one or two sentences on what changes for someone using Formasi CASN>

## What changed
- <one line per logical change>

## How I checked
- <commands run and their result>
- <screenshots for visible changes>
```

When the user asked for the PR, push and create it without showing a draft first, then send the link. Otherwise show the title and body and wait.
