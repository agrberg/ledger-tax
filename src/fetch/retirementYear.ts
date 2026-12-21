import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { format } from 'prettier';
import type { YearLimits } from '../retirement/types';
import { parseRetirementNotice, type RetirementFigures, type RetirementLimit } from './retirementNotice';

const LIMITS: RetirementLimit[] = ['electiveDeferralLimit', 'compensationLimit', 'hceCompThreshold', 'catchUpLimit'];

/** The limits move with inflation, so a change outside this range means a misread number. */
const MAX_GROWTH = 0.08;

export interface RetirementSources {
  year: number;
  /** For example "2026-66". */
  notice: string;
  noticeUrl: string;
  noticeText: string;
  /** The Internal Revenue Bulletin issue that prints the notice, for example "2026-48". */
  bulletin: string;
}

/**
 * Builds a year's limits from the notice. Each limit's "from" amount in the notice must equal the prior year's limit, so
 * a misread number, or a notice for the wrong year, fails here and never reaches a year file.
 */
export function buildRetirementYear(
  { year, notice, bulletin }: Pick<RetirementSources, 'year' | 'notice' | 'bulletin'>,
  figures: RetirementFigures,
  prior: YearLimits,
): YearLimits {
  for (const limit of LIMITS) {
    const { from, to } = figures[limit];
    if (from !== prior[limit])
      throw new Error(`${limit}: the notice says it was ${from}, but ${prior.year} has ${prior[limit]}.`);
    if (to < from || to / from - 1 > MAX_GROWTH)
      throw new Error(`${limit}: ${from} to ${to} is outside 0% to 8% growth.`);
  }
  return {
    year,
    electiveDeferralLimit: figures.electiveDeferralLimit.to,
    compensationLimit: figures.compensationLimit.to,
    hceCompThreshold: figures.hceCompThreshold.to,
    catchUpLimit: figures.catchUpLimit.to,
    source: { notice: `Notice ${notice}`, url: `https://www.irs.gov/irb/${bulletin}_IRB` },
  };
}

/** The text of src/retirement/years/<year>.ts, laid out the way the existing year files are. */
export function renderRetirementFile(limits: YearLimits): string {
  return `import type { YearLimits } from '../types';

export const LIMITS_${limits.year}: YearLimits = {
  year: ${limits.year},
  electiveDeferralLimit: ${limits.electiveDeferralLimit},
  compensationLimit: ${limits.compensationLimit},
  hceCompThreshold: ${limits.hceCompThreshold},
  catchUpLimit: ${limits.catchUpLimit},
  source: { notice: '${limits.source.notice}', url: '${limits.source.url}' },
};
`;
}

/** Adds the year's import and puts it first in the newest-first list. Throws when the year is already registered. */
export function registerLimits(registry: string, year: number): string {
  if (registry.includes(`LIMITS_${year}`)) throw new Error(`${year} is already in the registry.`);
  const typeImport = "import type { YearLimits } from '../types';";
  if (!registry.includes(typeImport) || !registry.includes('= [LIMITS_')) {
    throw new Error('Could not find the type import and the list in the registry.');
  }
  return registry
    .replace(typeImport, `${typeImport}\nimport { LIMITS_${year} } from './${year}';`)
    .replace('= [LIMITS_', `= [LIMITS_${year}, LIMITS_`);
}

export function renderRetirementEvidence(
  sources: RetirementSources,
  limits: YearLimits,
  figures: RetirementFigures,
): string {
  const rows = LIMITS.map(
    (limit) =>
      `| ${limit} | $${figures[limit].from.toLocaleString('en-US')} | $${limits[limit].toLocaleString('en-US')} |`,
  );
  return `# ${sources.year} retirement plan limits

Written by \`npm run fetch-year\`. Confirm each figure below against the notice before merging.

- Notice ${sources.notice}: ${sources.noticeUrl}
- Printed in Internal Revenue Bulletin ${sources.bulletin}: ${limits.source.url}

| Limit | ${sources.year - 1} (from the notice) | ${sources.year} |
| --- | --- | --- |
${rows.join('\n')}
`;
}

/**
 * Writes the year file, the registry entry, and the evidence file under \`directory\`, the repository root. Every check
 * runs before the first write, so a failure leaves nothing behind.
 *
 * @returns the paths written, relative to `directory`
 */
export async function applyRetirementYear(
  directory: string,
  sources: RetirementSources,
  prior: YearLimits,
): Promise<string[]> {
  const yearPath = `src/retirement/years/${sources.year}.ts`;
  const registryPath = 'src/retirement/years/index.ts';
  const evidencePath = `evidence/${sources.year}-retirement.md`;
  if (existsSync(join(directory, yearPath))) throw new Error(`${yearPath} already exists.`);

  const figures = parseRetirementNotice(sources.noticeText);
  const limits = buildRetirementYear(sources, figures, prior);
  const registry = await format(registerLimits(readFileSync(join(directory, registryPath), 'utf8'), sources.year), {
    parser: 'typescript',
    singleQuote: true,
    printWidth: 120,
  });
  const files = [
    [yearPath, renderRetirementFile(limits)],
    [registryPath, registry],
    [evidencePath, renderRetirementEvidence(sources, limits, figures)],
  ];
  for (const [path, text] of files) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), text);
  }
  return files.map(([path]) => path);
}
