import { createRequire } from 'node:module';
import { expect, test } from 'vitest';

const resolve = createRequire(import.meta.url).resolve;

test.each([
  ['ledger-tax/tax/years', 'src/tax/years/index.ts'],
  ['ledger-tax/tax/states', 'src/tax/states/index.ts'],
  ['ledger-tax/tax/states/codes', 'src/tax/states/codes.ts'],
  ['ledger-tax/tax/calculate', 'src/tax/calculate.ts'],
  ['ledger-tax/retirement/years', 'src/retirement/years/index.ts'],
  ['ledger-tax/retirement/types', 'src/retirement/types.ts'],
])('%s resolves to its source file', (specifier, file) => {
  expect(resolve(specifier).endsWith(file)).toBe(true);
});

test('a path outside the export map does not resolve', () => {
  expect(() => resolve('ledger-tax/fetch/revProc')).toThrow();
  expect(() => resolve('ledger-tax/package.json')).toThrow();
});
