# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

The shared tax engine, year tables, and state rules, installed by apps from a git tag. Pure TypeScript with no UI. [README.md](README.md) covers use, adding a year, and releases. [ARCHITECTURE.md](ARCHITECTURE.md) covers how the code fits together. [docs/sources.md](docs/sources.md) covers where each figure comes from.

## Repository is public

- Figures come from primary government documents only. Never commit a projected or unpublished figure, and never one from a news article or calculator.
- Test scenarios use invented people and amounts. No personal tax details in any file, commit message, or issue.
- Commit with the noreply email. Check `git config user.email` first.

## Commands

```sh
npm ci
npm run check       # format:check, lint, typecheck, test; run before you finish
npm run format      # prettier --write
npm test            # vitest run
```

## Conventions

- Prettier sets the style: single quotes, 120 columns. The Node version lives in `.tool-versions` and nowhere else.
- One input sanitizer, `normalizeInput` in `src/tax/input.ts`. Every boundary that accepts input goes through it.
- Year and state tables sort newest first, and a lookup takes the first entry at or before the requested year.
- Year files carry no comments. Provenance goes in the `source` string: the Revenue Procedure, plus any legislation that overrides it.
- Every year or state table has a `source` string naming the document it came from. A figure with no primary source says so there.
- Tests sit beside the source and go through public entry points: `calculateTax` for engine and state tests. Do not add an export only for a test.
- A change that adds or moves a module updates `ARCHITECTURE.md` in the same pull request. A change to the export map updates `src/exports.test.ts`.
- This repo does not use ledger-kit and has no managed `CLAUDE.md` block. Shared styles and app tooling live in ledger-kit, and nothing about them belongs here.
- A change here reaches an app only after a tagged release and a pin bump in that app. Bump `version` in the commit that is tagged.
- Comments explain a reason, not an action.
