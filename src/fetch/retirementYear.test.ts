import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { LIMITS_2025 } from '../retirement/years/2025';
import { LIMITS_2026 } from '../retirement/years/2026';
import {
  applyRetirementYear,
  buildRetirementYear,
  registerLimits,
  renderRetirementFile,
  type RetirementSources,
} from './retirementYear';
import { parseRetirementNotice } from './retirementNotice';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');
const committed = (year: number) => readFileSync(new URL(`../retirement/years/${year}.ts`, import.meta.url), 'utf8');

const sources = (year: number, notice: string, bulletin: string, fixtureName: string): RetirementSources => ({
  year,
  notice,
  bulletin,
  noticeUrl: `https://www.irs.gov/pub/irs-drop/n-${notice.slice(2, 4)}-${notice.slice(5)}.pdf`,
  noticeText: fixture(fixtureName),
});

const REGISTRY_THROUGH_2026 = `import type { YearLimits } from '../types';
import { LIMITS_2026 } from './2026';
import { LIMITS_2025 } from './2025';

/** Newest first. */
export const YEAR_LIMITS: readonly YearLimits[] = [LIMITS_2026, LIMITS_2025];
`;

function scratchRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'ledger-tax-retirement-'));
  mkdirSync(join(root, 'src/retirement/years'), { recursive: true });
  writeFileSync(join(root, 'src/retirement/years/index.ts'), REGISTRY_THROUGH_2026);
  return root;
}

test('building 2026 from Notice 2025-67 and the 2025 limits reproduces the committed file byte for byte', () => {
  const input = sources(2026, '2025-67', '2025-49', 'n-25-67');
  const built = buildRetirementYear(input, parseRetirementNotice(input.noticeText), LIMITS_2025);
  expect(built).toEqual(LIMITS_2026);
  expect(renderRetirementFile(built)).toBe(committed(2026));
});

test('a notice whose "from" amount is not the prior year, or that jumps more than 8%, is rejected', () => {
  const input = sources(2027, '2026-66', '2026-48', 'n-26-66');
  const figures = parseRetirementNotice(input.noticeText);
  expect(() => buildRetirementYear(input, figures, LIMITS_2025)).toThrow(/the notice says it was/);
  expect(() => buildRetirementYear(input, { ...figures, catchUpLimit: { from: 8000, to: 9000 } }, LIMITS_2026)).toThrow(
    /outside 0% to 8%/,
  );
});

test('2027 is written with its registry entry first and its evidence, from the live notice text', async () => {
  const root = scratchRoot();
  const paths = await applyRetirementYear(root, sources(2027, '2026-66', '2026-48', 'n-26-66'), LIMITS_2026);
  expect(paths).toEqual([
    'src/retirement/years/2027.ts',
    'src/retirement/years/index.ts',
    'evidence/2027-retirement.md',
  ]);
  const registry = readFileSync(join(root, 'src/retirement/years/index.ts'), 'utf8');
  expect(registry).toContain("import { LIMITS_2027 } from './2027';");
  expect(registry).toContain('[LIMITS_2027, LIMITS_2026, LIMITS_2025]');
  expect(readFileSync(join(root, 'src/retirement/years/2027.ts'), 'utf8')).toContain('electiveDeferralLimit: 25500');
  expect(readFileSync(join(root, 'evidence/2027-retirement.md'), 'utf8')).toContain(
    '| hceCompThreshold | $160,000 | $170,000 |',
  );
});

test('a second run is refused, and a failing notice writes nothing', async () => {
  const root = scratchRoot();
  const input = sources(2027, '2026-66', '2026-48', 'n-26-66');
  await applyRetirementYear(root, input, LIMITS_2026);
  await expect(applyRetirementYear(root, input, LIMITS_2026)).rejects.toThrow(/already exists/);

  const other = scratchRoot();
  const before = readdirSync(other, { recursive: true }).map(String).sort();
  await expect(applyRetirementYear(other, input, LIMITS_2025)).rejects.toThrow(/the notice says/);
  expect(readdirSync(other, { recursive: true }).map(String).sort()).toEqual(before);
  expect(existsSync(join(other, 'evidence'))).toBe(false);
});

test('registering a year that is there, or into a registry without the list, is refused', () => {
  expect(() => registerLimits(REGISTRY_THROUGH_2026, 2026)).toThrow(/already in the registry/);
  expect(() => registerLimits('export const x = 1;', 2027)).toThrow(/Could not find/);
});
