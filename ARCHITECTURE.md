# Architecture

`ledger-tax` has three parts that do not import each other except as shown:

```
src/tax/        engine, year tables, state rules      (public)
src/retirement/ retirement plan limits by year        (public)
src/fetch/      builds a new year from IRS and SSA documents; imports the two above, is imported by nothing (not exported)
```

`package.json` `exports` is the public surface. It maps `ledger-tax/tax/*`, `ledger-tax/tax/states/*`, `ledger-tax/tax/years`, `ledger-tax/retirement/*`, and `ledger-tax/retirement/years` to source files. Consumers compile the TypeScript themselves.

## Engine (`src/tax/`)

`calculateTax(input)` in `calculate.ts` runs these steps:

1. `normalizeInput` (`input.ts`) is the one sanitizer. Each amount is rounded to whole dollars, clamped, and kept non-negative except the capital-gains fields, which carry a loss. An unknown filing status or year resets to a default.
2. `classifyIncome` (`income.ts`) sorts income into an ordinary pool and a preferential pool (qualified dividends and long-term gains), nets short-term against long-term gains, and leaves any residual net loss for the jurisdiction to size.
3. `computeJurisdiction` (`jurisdiction.ts`) computes the tax for one `Jurisdiction`, which is data: ordinary bands, a deduction, an optional preferential ladder, and surcharges. Federal supplies all four (`federal.ts`). It applies the deduction (`deduction.ts`), fills the bands (`engine.ts`), sizes the capital-loss deduction and carryover, and assesses each surcharge (`surcharges.ts`: net investment income tax, Additional Medicare, Social Security, Medicare).
4. If `state` is set, `computeState` (`states/compute.ts`) builds a `Jurisdiction` from that state's rules and computes it. A locality taxes the state income after the state deduction. A typed `localRate` applies to taxable interest only.
5. `buildBreakdown` (`attribution.ts`) attributes the tax back to each income source, and `marginal.ts` measures the next-dollar cost by recalculating the return with one more dollar of each type.

`TaxResult` (`types.ts`) holds `federal`, `state`, and `local`, each a `JurisdictionResult`. `format.ts` holds display helpers.

### Interest types

| Field                    | Federal                  | State                                                            |
| ------------------------ | ------------------------ | ---------------------------------------------------------------- |
| `interest`               | Taxed. In the NIIT base. | Taxed.                                                           |
| `treasuryInterest`       | Taxed. In the NIIT base. | Never taxed (31 U.S.C. § 3124).                                  |
| `inStateMuniInterest`    | Never taxed.             | Taxed only if the state's `taxesInStateMuniInterest` is true.    |
| `outOfStateMuniInterest` | Never taxed.             | Taxed unless the state's `taxesOutOfStateMuniInterest` is false. |

Municipal interest stays out of `IncomeSource`, so it never reaches federal income or the NIIT base. `stateIncome` in `states/compute.ts` adds the municipal interest that a state taxes to that state's interest.

### Typed local rate

`TaxInput.localRate` is a fraction that `normalizeInput` clamps to 0 through `MAX_LOCAL_RATE` (0.2). `computeTypedLocal` applies it to taxable interest only. Wages, dividends, and gains are outside its base. With no state chosen, Treasury and in-state municipal interest are exempt, and out-of-state municipal interest is taxed.

## Year tables (`src/tax/years/`)

One file per year exports a `TaxYearTables` (`types.ts`). `index.ts` registers them in `TAX_YEARS`, derives `AVAILABLE_YEARS` from its keys, and sets `DEFAULT_TAX_YEAR`. `taxTablesFor` falls back to the default for an unknown year. [docs/sources.md](docs/sources.md) names the document behind each field.

To register a year by hand, add its import and a `TAX_YEARS` entry in `index.ts`, then add a row to the `perYear` array in `calculate.test.ts`: the standard deduction, the top of the 10% bracket, the Social Security wage base, and the total tax on $1M, captured by running `calculateTax` on that block's fixed scenario.

Retirement limits (`src/retirement/years/`) follow the same shape: one `YearLimits` per year, newest first, and `limitsFor(year)` throws for an unknown year.

## States (`src/tax/states/`)

A state is a `StateRules` object (`types.ts`) with:

- `years`: `StateYearTables`, newest first, each with brackets, the standard deduction, and a `source` string.
- Two municipal-interest flags.
- `surcharges`, such as the California 1% surtax.
- Optional hooks that read a `DeductionContext`: `deduction`, `credit`, and `additionalTax`.
- Optional `localities` (New York City, Maryland counties).

`index.ts` maps each `StateCode` (`codes.ts`) to its rules. The states with no income tax share `no-income-tax.ts`. `tablesForYear` picks the newest table at or before the year, and a year older than every table uses the oldest. A state has no preferential ladder, so capital gains fold into ordinary income.

### Adding a state

1. Add the code to `STATE_CODES` in `codes.ts`.
2. Create `<state>.ts` with a `StateRules` object. Use a hook only when the rule depends on income or federal tax.
3. Cite the form or page for each year in the `source` string.
4. Register the rules in `STATES` in `index.ts`.
5. Write the test first, from a worked example in the state's own instructions plus a case the state must not tax (for example Treasury interest).
6. Add the state to the list in `README.md`.

## Year pipeline (`src/fetch/`)

`fetchYear.ts` downloads the Revenue Procedure (PDF, read with `pdftotext`), the SSA notice (Federal Register plain text), and the retirement notice. The parsers (`revProc.ts`, `ssaNotice.ts`, `retirementNotice.ts`) pull out the figures. `buildYear.ts` and `retirementYear.ts` build the tables and reject a figure that moves more than 0% to 8% from the prior year or breaks a relationship the Code fixes between filing statuses. `applyYear.ts` runs every check before the first write, then writes the year file, the registry entry, and `evidence/<year>.md`. Fixtures in `src/fetch/fixtures/` are real document text the parsers are tested against.

`.github/workflows/tax-year-reminder.yml` runs each Monday from October to December and opens one issue while next year's file is missing. The command itself runs on a person's machine, because it needs the document numbers, which are not discovered.
