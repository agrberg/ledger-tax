import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LIMITS_2026 } from '../retirement/years/2026';
import { LIMITS_2027 } from '../retirement/years/2027';
import { parseRetirementNotice } from './retirementNotice';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.txt`, import.meta.url), 'utf8');

test('Notice 2025-67 reproduces the 2026 limits, including a threshold that remains and a sentence that wraps', () => {
  const figures = parseRetirementNotice(fixture('n-25-67'));
  expect(figures.electiveDeferralLimit.to).toBe(LIMITS_2026.electiveDeferralLimit);
  expect(figures.compensationLimit.to).toBe(LIMITS_2026.compensationLimit);
  expect(figures.hceCompThreshold.to).toBe(LIMITS_2026.hceCompThreshold);
  expect(figures.catchUpLimit.to).toBe(LIMITS_2026.catchUpLimit);
  expect(figures.hceCompThreshold).toEqual({ from: 160000, to: 160000 });
});

test('Notice 2026-66 reproduces the 2027 limits, and each "from" is the 2026 limit', () => {
  const figures = parseRetirementNotice(fixture('n-26-66'));
  expect(figures.electiveDeferralLimit).toEqual({
    from: LIMITS_2026.electiveDeferralLimit,
    to: LIMITS_2027.electiveDeferralLimit,
  });
  expect(figures.compensationLimit).toEqual({ from: LIMITS_2026.compensationLimit, to: LIMITS_2027.compensationLimit });
  expect(figures.hceCompThreshold).toEqual({ from: LIMITS_2026.hceCompThreshold, to: LIMITS_2027.hceCompThreshold });
  expect(figures.catchUpLimit).toEqual({ from: LIMITS_2026.catchUpLimit, to: LIMITS_2027.catchUpLimit });
});

test('a sentence that changes meaning, or one that is missing, is rejected', () => {
  const reworded = fixture('n-26-66').replace('is increased from $160,000 to $170,000', 'is set at $170,000');
  expect(() => parseRetirementNotice(reworded)).toThrow(/hceCompThreshold.*neither/);
  expect(() => parseRetirementNotice('nothing here')).toThrow(/Could not find/);
});

test('a sentence that moves its figures is read from its own sentence, not the next one', () => {
  const text = fixture('n-26-66').replace('from $8,000 to $8,500', 'from $9,000 to $9,500');
  expect(parseRetirementNotice(text).catchUpLimit).toEqual({ from: 9000, to: 9500 });
});
