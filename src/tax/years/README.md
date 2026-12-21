# Federal year tables

Each file here is one `TaxYearTables` (see `../types.ts`): a verified snapshot of one year's federal figures. `index.ts` registers them. `npm run fetch-year` writes a new year's file, its registry entry, and its evidence; see the repository README. [docs/sources.md](../../../docs/sources.md) names the document behind each figure and when it publishes. Only published figures are committed, never projections.

## Where each field comes from

| Field                                                               | Source                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `ordinaryBrackets` (min/max)                                        | that year's IRS Revenue Procedure (rate schedule)                                        |
| `standardDeduction`                                                 | same Revenue Procedure, but legislation can override the published amount for a year     |
| `capitalGains.breakpoints`                                          | same Revenue Procedure (maximum-capital-gains-rate amounts)                              |
| `socialSecurity.wageBase`                                           | SSA Contribution and Benefit Base                                                        |
| all `rate` fields, `niit.threshold`, `additionalMedicare.threshold` | statutory: carried forward unchanged, and confirmed each year that no new law moved them |

## Notes

- `mfs` ordinary brackets mirror `single` except the top bracket, which starts at half of the `mfj` threshold. `mfs` capital-gains breakpoints are the IRS's published figures, only approximately half of `mfj`, because IRS rounding can put a breakpoint a few dollars off.
- Year files carry no comments. Record provenance in the `source` string (Revenue Procedure, plus any overriding legislation).

## Registering a year by hand

1. Add `import { TAX_YEAR_<year> } from './<year>'` and `<year>: TAX_YEAR_<year>` to `TAX_YEARS` in `index.ts`. `AVAILABLE_YEARS` derives from its keys.
2. Decide whether `DEFAULT_TAX_YEAR` becomes the new year. It is a deliberate choice, not automatic.
3. Add a row to the `perYear` array in `../calculate.test.ts`: the standard deduction, the top of the 10% bracket, the Social Security wage base, and the precomputed $1M total tax, captured by running `calculateTax` on that block's fixed scenario.
