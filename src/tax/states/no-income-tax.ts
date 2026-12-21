import { AVAILABLE_YEARS } from '../years';
import { ladder } from './ladder';
import type { StateCode } from './codes';
import type { StateRules, StateYearTables } from './types';

const flat = ladder([0], [0]);
const zero = { single: 0, mfs: 0, mfj: 0, hoh: 0 };

/** A state with no tax on wages, interest, dividends, or capital gains has one zero-rate table for every year. */
const noIncomeTaxYears = (source: string): StateYearTables[] =>
  [...AVAILABLE_YEARS]
    .sort((a, b) => b - a)
    .map((year) => ({
      year,
      source,
      ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
      standardDeduction: zero,
    }));

const noIncomeTaxState = (code: StateCode, name: string, source: string): StateRules => ({
  code,
  name,
  years: noIncomeTaxYears(source),
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: false,
  surcharges: () => [],
});

export const ALASKA = noIncomeTaxState(
  'AK',
  'Alaska',
  'Alaska Department of Revenue, Tax Division annual report: the Legislature repealed the individual income tax in 1980',
);
export const FLORIDA = noIncomeTaxState(
  'FL',
  'Florida',
  'Florida Constitution, Article VII, Section 5(a): no personal income tax on natural persons',
);
export const NEVADA = noIncomeTaxState(
  'NV',
  'Nevada',
  'Nevada Constitution, Article 10, Section 1: personal income taxes are prohibited',
);
export const SOUTH_DAKOTA = noIncomeTaxState(
  'SD',
  'South Dakota',
  'South Dakota Department of Revenue, individual taxes page: the state imposes no individual income tax',
);
export const TENNESSEE = noIncomeTaxState(
  'TN',
  'Tennessee',
  'Tennessee Department of Revenue, Hall income tax page: the tax on interest and dividends is repealed for periods beginning on or after January 1, 2021',
);
export const TEXAS = noIncomeTaxState(
  'TX',
  'Texas',
  'Texas Constitution, Article 8, Section 24-a: no tax on the net income of individuals',
);
export const WASHINGTON = noIncomeTaxState(
  'WA',
  'Washington',
  'Washington Department of Revenue, capital gains tax page: no tax on wages or interest; the capital gains excise tax is not modelled',
);
export const WYOMING = noIncomeTaxState(
  'WY',
  'Wyoming',
  'Wyoming Legislative Service Office, Wyoming tax structure (June 2025): a 0% individual income tax rate, citing Article 15, Section 18 of the Constitution',
);
