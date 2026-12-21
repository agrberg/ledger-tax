import type { FilingStatus, OrdinaryBracket, TaxYearTables } from '../tax/types';
import type { RevProcFigures } from './revProc';
import type { SsaWageBase } from './ssaNotice';

const STATUSES: FilingStatus[] = ['single', 'mfj', 'hoh', 'mfs'];

/** Every indexed figure moves with inflation, so a change outside this range means a misread number. */
const MIN_GROWTH = 0;
const MAX_GROWTH = 0.08;

export interface YearInput {
  year: number;
  /** The Revenue Procedure number, for example "2025-32". */
  revProc: string;
  figures: RevProcFigures;
  ssa: SsaWageBase;
  prior: TaxYearTables;
}

function assertGrowth(label: string, now: number, before: number) {
  const growth = now / before - 1;
  if (growth < MIN_GROWTH || growth > MAX_GROWTH) {
    throw new Error(`${label}: ${before} to ${now} is ${(growth * 100).toFixed(1)}% growth, outside 0% to 8%.`);
  }
}

const bounds = (brackets: OrdinaryBracket[]) => brackets.slice(0, -1).map((bracket) => bracket.max);

/** The relationships between filing statuses that the Code fixes, which catch a figure read into the wrong column. */
function assertStatusRelationships({ ordinaryBrackets, standardDeduction }: RevProcFigures) {
  const single = bounds(ordinaryBrackets.single);
  const mfj = bounds(ordinaryBrackets.mfj);
  const mfs = bounds(ordinaryBrackets.mfs);
  // Joint brackets are double the single ones until the 37% bracket, where Congress set its own start.
  single.slice(0, -1).forEach((bound, index) => {
    if (mfj[index] !== bound * 2)
      throw new Error(`The joint bound ${mfj[index]} is not twice the single bound ${bound}.`);
  });
  // Separate returns match single until the 37% bracket, which starts at half the joint bound.
  single.slice(0, -1).forEach((bound, index) => {
    if (mfs[index] !== bound) throw new Error(`The separate bound ${mfs[index]} is not the single bound ${bound}.`);
  });
  if (mfs.at(-1) !== mfj.at(-1)! / 2) throw new Error('The separate 37% bound is not half the joint one.');
  if (standardDeduction.mfj !== standardDeduction.single * 2)
    throw new Error('The joint standard deduction is not twice the single one.');
  if (standardDeduction.mfs !== standardDeduction.single)
    throw new Error('The separate standard deduction is not the single one.');
}

/**
 * Assembles a year's tables from the two source documents and the year before it. The statutory figures (rates, the
 * net investment income tax, Medicare) carry forward unchanged, and every indexed figure is checked against the prior
 * year's, so a misread number fails here and never reaches a year file.
 */
export function buildYear({ year, revProc, figures, ssa, prior }: YearInput): TaxYearTables {
  if (ssa.year !== year) throw new Error(`The SSA notice is for ${ssa.year}, not ${year}.`);
  if (ssa.currentBase !== prior.socialSecurity.wageBase) {
    throw new Error(
      `The notice's current base ${ssa.currentBase} is not the ${prior.year} wage base ${prior.socialSecurity.wageBase}.`,
    );
  }
  assertGrowth('Social Security wage base', ssa.wageBase, prior.socialSecurity.wageBase);
  assertStatusRelationships(figures);

  for (const status of STATUSES) {
    bounds(figures.ordinaryBrackets[status]).forEach((bound, index) =>
      assertGrowth(`${status} bracket ${index + 1}`, bound, prior.ordinaryBrackets[status][index].max),
    );
    assertGrowth(`${status} standard deduction`, figures.standardDeduction[status], prior.standardDeduction[status]);
    const { rate0Max, rate15Max } = figures.capitalGainsBreakpoints[status];
    assertGrowth(`${status} 0% capital gains breakpoint`, rate0Max, prior.capitalGains.breakpoints[status].rate0Max);
    assertGrowth(`${status} 15% capital gains breakpoint`, rate15Max, prior.capitalGains.breakpoints[status].rate15Max);
  }

  return {
    year,
    source: `IRS Rev. Proc. ${revProc}`,
    ordinaryBrackets: figures.ordinaryBrackets,
    standardDeduction: figures.standardDeduction,
    capitalGains: { breakpoints: figures.capitalGainsBreakpoints, rates: prior.capitalGains.rates },
    niit: prior.niit,
    socialSecurity: { rate: prior.socialSecurity.rate, wageBase: ssa.wageBase },
    medicare: prior.medicare,
    additionalMedicare: prior.additionalMedicare,
  };
}

const number = (value: number) => (value === Infinity ? 'Infinity' : String(value));
const inline = (record: object) =>
  `{ ${Object.entries(record)
    .map(([key, value]) => `${key}: ${number(value)}`)
    .join(', ')} }`;

/** The text of src/tax/years/<year>.ts, laid out the way the existing year files are. */
export function renderYearFile(tables: TaxYearTables): string {
  const brackets = (status: FilingStatus) =>
    tables.ordinaryBrackets[status].map((bracket) => `      ${inline(bracket)},`).join('\n');
  const perStatus = (values: Record<FilingStatus, number>) =>
    STATUSES.map((status) => `    ${status}: ${number(values[status])},`).join('\n');
  const breakpoints = STATUSES.map(
    (status) => `      ${status}: ${inline(tables.capitalGains.breakpoints[status])},`,
  ).join('\n');
  return `import type { TaxYearTables } from '../types';

export const TAX_YEAR_${tables.year}: TaxYearTables = {
  year: ${tables.year},
  source: '${tables.source}',
  ordinaryBrackets: {
${STATUSES.map((status) => `    ${status}: [\n${brackets(status)}\n    ],`).join('\n')}
  },
  standardDeduction: {
${perStatus(tables.standardDeduction)}
  },
  capitalGains: {
    breakpoints: {
${breakpoints}
    },
    rates: ${inline(tables.capitalGains.rates)},
  },
  niit: {
    rate: ${tables.niit.rate},
    threshold: ${inline(tables.niit.threshold)},
  },
  socialSecurity: ${inline(tables.socialSecurity)},
  medicare: ${inline(tables.medicare)},
  additionalMedicare: {
    rate: ${tables.additionalMedicare.rate},
    threshold: ${inline(tables.additionalMedicare.threshold)},
  },
};
`;
}
