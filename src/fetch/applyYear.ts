import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { FilingStatus, TaxYearTables } from '../tax/types';
import { buildYear, renderYearFile } from './buildYear';
import { parseRevProc, revProcExcerpts } from './revProc';
import { parseSsaNotice } from './ssaNotice';

const STATUS_LABELS: Record<FilingStatus, string> = {
  mfj: 'Married filing jointly (Table 1)',
  hoh: 'Head of household (Table 2)',
  single: 'Single (Table 3)',
  mfs: 'Married filing separately (Table 4)',
};
const STATUSES = Object.keys(STATUS_LABELS) as FilingStatus[];

export interface YearSources {
  year: number;
  /** For example "2026-35". */
  revProc: string;
  revProcUrl: string;
  revProcText: string;
  /** The Federal Register document number of the SSA notice, for example "2026-21796". */
  ssaDocument: string;
  ssaUrl: string;
  ssaText: string;
}

/** Adds the year's import and registry entry after the last of each. Throws when the year is already registered. */
export function registerYear(registry: string, year: number): string {
  if (registry.includes(`TAX_YEAR_${year}`)) throw new Error(`${year} is already in the registry.`);
  const lines = registry.split('\n');
  const lastIndex = (test: (line: string) => boolean) => lines.map(test).lastIndexOf(true);
  const lastImport = lastIndex((line) => line.startsWith('import { TAX_YEAR_'));
  const lastEntry = lastIndex((line) => line.startsWith('  20') && line.includes(': TAX_YEAR_'));
  if (lastImport === -1 || lastEntry === -1) throw new Error('Could not find the imports and entries in the registry.');
  lines.splice(lastEntry + 1, 0, `  ${year}: TAX_YEAR_${year},`);
  lines.splice(lastImport + 1, 0, `import { TAX_YEAR_${year} } from './${year}';`);
  return lines.join('\n');
}

const list = (values: number[]) => values.map((value) => `$${value.toLocaleString('en-US')}`).join(', ');

/** The proof a reviewer checks: each figure beside the document text it was read from. */
export function renderEvidence(sources: YearSources, tables: TaxYearTables): string {
  const excerpts = revProcExcerpts(sources.revProcText);
  const brackets = STATUSES.map(
    (status) => `### ${STATUS_LABELS[status]}

${list(tables.ordinaryBrackets[status].slice(1).map((bracket) => bracket.min))}

> ${excerpts.tables[status]}`,
  ).join('\n\n');
  const deductions = STATUSES.map((status) => `- ${status}: ${list([tables.standardDeduction[status]])}`).join('\n');
  const breakpoints = STATUSES.map((status) => {
    const { rate0Max, rate15Max } = tables.capitalGains.breakpoints[status];
    return `- ${status}: ${list([rate0Max, rate15Max])}`;
  }).join('\n');

  return `# ${sources.year} federal figures

Written by \`npm run fetch-year\`. Confirm each figure below against its document before merging.

- Rev. Proc. ${sources.revProc}: ${sources.revProcUrl}
- SSA notice, Federal Register document ${sources.ssaDocument}: ${sources.ssaUrl}

## Ordinary brackets: where each rate after the 10% rate starts

${brackets}

## Standard deduction

${deductions}

> ${excerpts.standardDeduction}

## Capital gains breakpoints (0% maximum, 15% maximum)

${breakpoints}

> ${excerpts.capitalGains}

## Social Security wage base

${list([tables.socialSecurity.wageBase])}, from the SSA notice (Federal Register document ${sources.ssaDocument}).

## Carried forward from ${sources.year - 1}, confirm that no new law moved them

- Ordinary rates, capital gains rates, the 3.8% net investment income tax and its thresholds, Medicare 1.45%, Additional Medicare 0.9% and its thresholds, and Social Security 6.2%.
`;
}

/**
 * Builds the year from its sources and writes the year file, the registry entry, and the evidence file under
 * `directory`, the repository root. Every check runs before the first write, so a failure leaves nothing behind.
 *
 * @returns the paths written, relative to `directory`
 */
export function applyYear(directory: string, sources: YearSources, prior: TaxYearTables): string[] {
  const yearPath = `src/tax/years/${sources.year}.ts`;
  const registryPath = 'src/tax/years/index.ts';
  const evidencePath = `evidence/${sources.year}.md`;
  if (existsSync(join(directory, yearPath))) throw new Error(`${yearPath} already exists.`);

  const tables = buildYear({
    year: sources.year,
    revProc: sources.revProc,
    figures: parseRevProc(sources.revProcText),
    ssa: parseSsaNotice(sources.ssaText),
    prior,
  });
  const registry = registerYear(readFileSync(join(directory, registryPath), 'utf8'), sources.year);
  const files = [
    [yearPath, renderYearFile(tables)],
    [registryPath, registry],
    [evidencePath, renderEvidence(sources, tables)],
  ];
  for (const [path, text] of files) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), text);
  }
  return files.map(([path]) => path);
}
