import type { YearLimits } from '../types';
import { LIMITS_2027 } from './2027';
import { LIMITS_2026 } from './2026';
import { LIMITS_2025 } from './2025';
import { LIMITS_2024 } from './2024';
import { LIMITS_2023 } from './2023';

/** Newest first. */
export const YEAR_LIMITS: readonly YearLimits[] = [LIMITS_2027, LIMITS_2026, LIMITS_2025, LIMITS_2024, LIMITS_2023];

export function limitsFor(year: number): YearLimits {
  const limits = YEAR_LIMITS.find((row) => row.year === year);
  if (!limits) throw new RangeError(`No limits for year ${year}`);
  return limits;
}
