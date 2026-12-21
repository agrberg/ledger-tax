import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { TAX_YEAR_2026 } from '../tax/years/2026';
import { parseSsaNotice } from './ssaNotice';

const notice = readFileSync(new URL('./fixtures/fr-2026-21796.txt', import.meta.url), 'utf8');

test('the 2027 notice gives the 2027 wage base, and the base it calls current is the committed 2026 wage base', () => {
  const { year, wageBase, currentBase } = parseSsaNotice(notice);
  expect({ year, wageBase }).toEqual({ year: 2027, wageBase: 192300 });
  expect(currentBase).toBe(TAX_YEAR_2026.socialSecurity.wageBase);
});

test('a changed wage base digit still parses, so the chain check against the prior year is what catches it', () => {
  const edited = notice.replaceAll('$192,300', '$192,800');
  expect(parseSsaNotice(edited).wageBase).toBe(192800);
  expect(parseSsaNotice(edited).currentBase).toBe(TAX_YEAR_2026.socialSecurity.wageBase);
});

test('text that is not the notice is rejected', () => {
  expect(() => parseSsaNotice('nothing here')).toThrow(/Could not find/);
  expect(() => parseSsaNotice('The OASDI contribution and benefit base is $1 for remuneration paid in 2027')).toThrow(
    /current base/,
  );
});
