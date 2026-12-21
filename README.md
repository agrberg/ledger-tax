# ledger-tax

U.S. federal and state income tax tables, the engine that applies them, and the tools that add each new year from the IRS and SSA documents. It is TypeScript source with no React, no DOM, and no build step. Apps install it from a git tag and compile it themselves, as with [ledger-kit](https://github.com/agrberg/ledger-kit), the theme and tooling package.

## Use

```sh
npm install "git+https://github.com/agrberg/ledger-tax.git#v1.0.0"
```

```ts
import { calculateTax } from 'ledger-tax/tax/calculate';
import { AVAILABLE_YEARS } from 'ledger-tax/tax/years';
import { limitsFor } from 'ledger-tax/retirement/years';
```

`calculateTax(input)` takes a `TaxInput` and returns a `TaxResult` with federal, state, and local results side by side. The `exports` map in `package.json` lists every importable path, and `src/exports.test.ts` checks it. Anything outside the map, such as `src/fetch/`, is not importable.

## What it covers

- Federal brackets, standard deduction, capital gains, and payroll and investment surcharges for 2019 through 2027.
- State income tax for CA, IL, MA, MD, MN, NH, NJ, NY, OR, PA, and VA, with New York City and Maryland county tax. AK, FL, NV, SD, TN, TX, WA, and WY have none.
- Retirement plan limits (401(k) deferral, compensation, highly compensated employee, and catch-up) for 2023 through 2027.

Where each figure comes from is in [docs/sources.md](docs/sources.md). How the code fits together is in [ARCHITECTURE.md](ARCHITECTURE.md).

## Develop

```sh
npm ci
npm run check   # format, lint, typecheck, test
```

The Node version is pinned in `.tool-versions`. CI runs `npm run check` on every pull request.

## Add a tax year

Each October and November the IRS and SSA publish the next year's figures. From October to December a reminder workflow opens an issue each Monday while next year's file is missing. A person runs the tool, because it needs document numbers that a script cannot discover: the Revenue Procedure number, the Federal Register document number of the SSA notice, the retirement limits notice number, and the Internal Revenue Bulletin issue.

Install `pdftotext` (from poppler) and run `npm run fetch-year -- <year> --rev-proc … --ssa-doc … --notice … --bulletin …`. It writes the year file, the registry entry, and `evidence/<year>.md`, which sets each figure beside the document text it was read from. `fetch-year` prints the steps it leaves to a human: read the evidence against the documents, add the `perYear` test row (see [ARCHITECTURE.md](ARCHITECTURE.md)), and decide whether the year becomes `DEFAULT_TAX_YEAR`. The checks a human owns each year are listed in [docs/sources.md](docs/sources.md). State tables are added by hand.

## Release

A release is a git tag `vX.Y.Z`, with `version` in `package.json` bumped in the same commit. An app pins the tag in its `package.json` and takes a change by bumping the pin.
