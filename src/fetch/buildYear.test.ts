import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TAX_YEAR_2025 } from '../tax/years/2025';
import { TAX_YEAR_2026 } from '../tax/years/2026';
import { buildYear, renderYearFile } from './buildYear';
import { parseRevProc } from './revProc';
import { parseSsaNotice } from './ssaNotice';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');
const committed = (year: number) => readFileSync(new URL(`../tax/years/${year}.ts`, import.meta.url), 'utf8');

const ssa2026 = parseSsaNotice(fixture('fr-2025-19763'));
const revProc2026 = () => parseRevProc(fixture('rp-25-32'));

test('building 2026 from Rev. Proc. 2025-32, the SSA figures, and the 2025 tables reproduces the committed file byte for byte', () => {
  const built = buildYear({
    year: 2026,
    revProc: '2025-32',
    figures: revProc2026(),
    ssa: ssa2026,
    prior: TAX_YEAR_2025,
  });
  expect(built).toEqual(TAX_YEAR_2026);
  expect(renderYearFile(built)).toBe(committed(2026));
});

test('a notice for another year, or one whose current base is not the prior wage base, is rejected', () => {
  const input = { year: 2026, revProc: '2025-32', figures: revProc2026(), prior: TAX_YEAR_2025 };
  expect(() => buildYear({ ...input, ssa: { ...ssa2026, year: 2027 } })).toThrow(/not 2026/);
  expect(() => buildYear({ ...input, ssa: { ...ssa2026, currentBase: 176000 } })).toThrow(/current base/);
});

test('a wage base or bracket bound that jumps outside 0% to 8% growth is rejected', () => {
  const input = { year: 2026, revProc: '2025-32', figures: revProc2026(), prior: TAX_YEAR_2025 };
  expect(() => buildYear({ ...input, ssa: { ...ssa2026, wageBase: 192800 } })).toThrow(/wage base.*growth/);
  const figures = revProc2026();
  figures.ordinaryBrackets.single[3].max = 301775;
  expect(() => buildYear({ ...input, figures, ssa: ssa2026 })).toThrow(/growth|twice/);
});

test('a bound read into the wrong filing status is rejected', () => {
  const figures = revProc2026();
  figures.ordinaryBrackets.mfj[1].max += 100;
  expect(() => buildYear({ year: 2026, revProc: '2025-32', figures, ssa: ssa2026, prior: TAX_YEAR_2025 })).toThrow(
    /twice/,
  );
});

test('2027 builds from Rev. Proc. 2026-35, the 2027 SSA notice, and the 2026 tables', () => {
  const ssa = parseSsaNotice(fixture('fr-2026-21796'));
  const built = buildYear({
    year: 2027,
    revProc: '2026-35',
    figures: parseRevProc(fixture('rp-26-35')),
    ssa,
    prior: TAX_YEAR_2026,
  });
  expect(built.socialSecurity.wageBase).toBe(192300);
  expect(built.standardDeduction).toEqual({ single: 16600, mfj: 33200, hoh: 24925, mfs: 16600 });
  expect(built.source).toBe('IRS Rev. Proc. 2026-35');
});
