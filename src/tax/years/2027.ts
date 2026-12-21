import type { TaxYearTables } from '../types';

export const TAX_YEAR_2027: TaxYearTables = {
  year: 2027,
  source: 'IRS Rev. Proc. 2026-35',
  ordinaryBrackets: {
    single: [
      { rate: 0.1, min: 0, max: 12800 },
      { rate: 0.12, min: 12800, max: 52025 },
      { rate: 0.22, min: 52025, max: 109125 },
      { rate: 0.24, min: 109125, max: 208325 },
      { rate: 0.32, min: 208325, max: 264550 },
      { rate: 0.35, min: 264550, max: 661375 },
      { rate: 0.37, min: 661375, max: Infinity },
    ],
    mfj: [
      { rate: 0.1, min: 0, max: 25600 },
      { rate: 0.12, min: 25600, max: 104050 },
      { rate: 0.22, min: 104050, max: 218250 },
      { rate: 0.24, min: 218250, max: 416650 },
      { rate: 0.32, min: 416650, max: 529100 },
      { rate: 0.35, min: 529100, max: 793650 },
      { rate: 0.37, min: 793650, max: Infinity },
    ],
    hoh: [
      { rate: 0.1, min: 0, max: 18250 },
      { rate: 0.12, min: 18250, max: 69650 },
      { rate: 0.22, min: 69650, max: 109100 },
      { rate: 0.24, min: 109100, max: 208300 },
      { rate: 0.32, min: 208300, max: 264550 },
      { rate: 0.35, min: 264550, max: 661350 },
      { rate: 0.37, min: 661350, max: Infinity },
    ],
    mfs: [
      { rate: 0.1, min: 0, max: 12800 },
      { rate: 0.12, min: 12800, max: 52025 },
      { rate: 0.22, min: 52025, max: 109125 },
      { rate: 0.24, min: 109125, max: 208325 },
      { rate: 0.32, min: 208325, max: 264550 },
      { rate: 0.35, min: 264550, max: 396825 },
      { rate: 0.37, min: 396825, max: Infinity },
    ],
  },
  standardDeduction: {
    single: 16600,
    mfj: 33200,
    hoh: 24925,
    mfs: 16600,
  },
  capitalGains: {
    breakpoints: {
      single: { rate0Max: 51050, rate15Max: 563200 },
      mfj: { rate0Max: 102100, rate15Max: 633600 },
      hoh: { rate0Max: 68350, rate15Max: 598400 },
      mfs: { rate0Max: 51050, rate15Max: 316800 },
    },
    rates: { rate0: 0, rate15: 0.15, rate20: 0.2 },
  },
  niit: {
    rate: 0.038,
    threshold: { single: 200000, mfj: 250000, hoh: 200000, mfs: 125000 },
  },
  socialSecurity: { rate: 0.062, wageBase: 192300 },
  medicare: { rate: 0.0145 },
  additionalMedicare: {
    rate: 0.009,
    threshold: { single: 200000, mfj: 250000, hoh: 200000, mfs: 125000 },
  },
};
