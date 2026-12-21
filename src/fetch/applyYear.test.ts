import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { TAX_YEAR_2026 } from '../tax/years/2026';
import { applyYear, registerYear, type YearSources } from './applyYear';
import { buildYear, renderYearFile } from './buildYear';
import { parseRevProc } from './revProc';
import { parseSsaNotice } from './ssaNotice';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');

const sources2027 = (): YearSources => ({
  year: 2027,
  revProc: '2026-35',
  revProcUrl: 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf',
  revProcText: fixture('rp-26-35'),
  ssaDocument: '2026-21796',
  ssaUrl: 'https://www.federalregister.gov/d/2026-21796',
  ssaText: fixture('fr-2026-21796'),
});

/** A registry that ends at 2026 however many years the real one holds, so these tests do not change as years are added. */
const REGISTRY_THROUGH_2026 = `import type { TaxYearTables } from '../types';
import { TAX_YEAR_2025 } from './2025';
import { TAX_YEAR_2026 } from './2026';

export const TAX_YEARS: Record<number, TaxYearTables> = {
  2025: TAX_YEAR_2025,
  2026: TAX_YEAR_2026,
};

export const DEFAULT_TAX_YEAR = 2026;
`;

/** A scratch folder holding that registry, so a run can write without touching the repository. */
function scratchRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'ledger-tax-apply-'));
  mkdirSync(join(root, 'src/tax/years'), { recursive: true });
  writeFileSync(join(root, 'src/tax/years/index.ts'), REGISTRY_THROUGH_2026);
  return root;
}

const written = (root: string) => readdirSync(root, { recursive: true }).map(String).sort();

test('a year is built, registered, and written with its evidence', () => {
  const root = scratchRoot();
  const paths = applyYear(root, sources2027(), TAX_YEAR_2026);
  expect(paths).toEqual(['src/tax/years/2027.ts', 'src/tax/years/index.ts', 'evidence/2027.md']);

  const expected = buildYear({
    year: 2027,
    revProc: '2026-35',
    figures: parseRevProc(fixture('rp-26-35')),
    ssa: parseSsaNotice(fixture('fr-2026-21796')),
    prior: TAX_YEAR_2026,
  });
  expect(readFileSync(join(root, 'src/tax/years/2027.ts'), 'utf8')).toBe(renderYearFile(expected));

  const registry = readFileSync(join(root, 'src/tax/years/index.ts'), 'utf8');
  expect(registry).toContain("import { TAX_YEAR_2027 } from './2027';");
  expect(registry).toContain('  2027: TAX_YEAR_2027,');
  expect(registry.indexOf('TAX_YEAR_2027 }')).toBeGreaterThan(registry.indexOf('TAX_YEAR_2026 }'));
  expect(registry).toContain('export const DEFAULT_TAX_YEAR = 2026;');

  const evidence = readFileSync(join(root, 'evidence/2027.md'), 'utf8');
  expect(evidence).toContain('https://www.irs.gov/pub/irs-drop/rp-26-35.pdf');
  expect(evidence).toContain('$192,300');
  expect(evidence).toContain('$33,200');
  expect(evidence).toContain('Over $793,650');
});

test('a second run for the same year is refused and leaves the files as they were', () => {
  const root = scratchRoot();
  applyYear(root, sources2027(), TAX_YEAR_2026);
  const before = readFileSync(join(root, 'src/tax/years/index.ts'), 'utf8');
  expect(() => applyYear(root, sources2027(), TAX_YEAR_2026)).toThrow(/already exists/);
  expect(readFileSync(join(root, 'src/tax/years/index.ts'), 'utf8')).toBe(before);
});

test('a source that fails a check writes nothing', () => {
  const root = scratchRoot();
  const before = written(root);
  const sources = { ...sources2027(), ssaText: fixture('fr-2026-21796').replaceAll('$192,300', '$292,300') };
  expect(() => applyYear(root, sources, TAX_YEAR_2026)).toThrow(/growth/);
  expect(written(root)).toEqual(before);
  expect(existsSync(join(root, 'evidence'))).toBe(false);
});

test('registering a year that is already there is refused, and a registry without entries is rejected', () => {
  const registry = readFileSync(new URL('../tax/years/index.ts', import.meta.url), 'utf8');
  expect(() => registerYear(registry, 2026)).toThrow(/already in the registry/);
  expect(() => registerYear('export const x = 1;', 2027)).toThrow(/Could not find/);
});
