import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TAX_YEAR_2026 } from '../tax/years/2026';
import { parseRevProc } from './revProc';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');

test('reading Rev. Proc. 2025-32 reproduces every ordinary, deduction, and capital gains figure in the 2026 tables', () => {
  const figures = parseRevProc(fixture('rp-25-32'));
  expect(figures.ordinaryBrackets).toEqual(TAX_YEAR_2026.ordinaryBrackets);
  expect(figures.standardDeduction).toEqual(TAX_YEAR_2026.standardDeduction);
  expect(figures.capitalGainsBreakpoints).toEqual(TAX_YEAR_2026.capitalGains.breakpoints);
});

test('one changed digit in a bracket bound is rejected', () => {
  const edited = fixture('rp-25-32').replace('Over $100,800 but not over', 'Over $100,900 but not over');
  expect(() => parseRevProc(edited)).toThrow();
});

test('one changed digit in a printed tax amount is rejected', () => {
  const edited = fixture('rp-25-32').replace('$2,480 plus 12%', '$2,408 plus 12%');
  expect(() => parseRevProc(edited)).toThrow(/printed for the 0.12 bracket/);
});

test('text that is not a Revenue Procedure is rejected', () => {
  expect(() => parseRevProc('nothing here')).toThrow(/Could not find/);
});

test('reading Rev. Proc. 2026-35 gives the 2027 figures, and the wording that changed from 2026 still parses', () => {
  const figures = parseRevProc(fixture('rp-26-35'));
  expect(figures.standardDeduction).toEqual({ single: 16600, mfj: 33200, hoh: 24925, mfs: 16600 });
  expect(figures.ordinaryBrackets.single.map((bracket) => bracket.min)).toEqual([
    0, 12800, 52025, 109125, 208325, 264550, 661375,
  ]);
  expect(figures.ordinaryBrackets.mfj.at(-1)).toEqual({ rate: 0.37, min: 793650, max: Infinity });
  expect(figures.capitalGainsBreakpoints.hoh).toEqual({ rate0Max: 68350, rate15Max: 598400 });
});
