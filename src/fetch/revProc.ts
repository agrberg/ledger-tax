import type { CapitalGainsBreakpoints, FilingStatus, OrdinaryBracket, TaxYearTables } from '../tax/types';

/** The figures one inflation-adjustment Revenue Procedure sets. The Social Security wage base comes from the SSA. */
export type RevProcFigures = Pick<TaxYearTables, 'ordinaryBrackets' | 'standardDeduction'> & {
  capitalGainsBreakpoints: Record<FilingStatus, CapitalGainsBreakpoints>;
};

const WHITESPACE = /\s+/g;
const NOT_OVER = /Not over \$([\d,]+)/;
const OVER = /Over \$([\d,]+)/g;
const RATE = /(\d+)% of/g;
// https://agrberg.github.io/rubexper/#%2F%5C%24%28%5B%5Cd%2C%5D%2B%28%3F%3A%5C.%5Cd%2B%29%3F%29%20plus%20%28%5Cd%2B%29%25%20of%2F
const TAX_PLUS = /\$([\d,]+(?:\.\d+)?) plus (\d+)% of/g;
const DOLLARS = /\$([\d,]+)/g;
const CAPITAL_GAINS_HEADING = 'Maximum Capital Gains Rate (§ 1(h), § 1(j)(5))';
// The section number moves between years (.14 in 2026, .15 in 2027), so the heading is found without it.
const STANDARD_DEDUCTION_HEADING = /\.\d+ Standard Deduction\./;

const ORDINARY_RATES = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

/** Section 1(j)(2) prints one table per filing status. Tables 1 to 4 are these, in this order. */
const TABLE_ORDER: FilingStatus[] = ['mfj', 'hoh', 'single', 'mfs'];

const CAPITAL_GAINS_ROWS: Record<FilingStatus, RegExp> = {
  // The row label wraps, so the amounts can print before the words "Surviving Spouse".
  // https://agrberg.github.io/rubexper/#%2FMarried%20Individuals%20Filing%20Joint%20Returns%20and%20%28%3F%3ASurviving%20Spouse%20%29%3F%5C%24%28%5B%5Cd%2C%5D%2B%29%20%5C%24%28%5B%5Cd%2C%5D%2B%29%2F
  mfj: /Married Individuals Filing Joint Returns and (?:Surviving Spouse )?\$([\d,]+) \$([\d,]+)/,
  mfs: /Married Individuals Filing Separate Returns \$([\d,]+) \$([\d,]+)/,
  hoh: /Heads of Households? \$([\d,]+) \$([\d,]+)/,
  single: /All Other Individuals \$([\d,]+) \$([\d,]+)/,
};

const dollars = (text: string) => Number(text.replaceAll(',', ''));
const flat = (text: string) => text.replace(WHITESPACE, ' ');

function between(text: string, start: string | RegExp, end: string): string {
  const from = typeof start === 'string' ? text.indexOf(start) : text.search(start);
  if (from === -1) throw new Error(`Could not find "${start}".`);
  const to = text.indexOf(end, from + 1);
  if (to === -1) throw new Error(`Could not find "${end}" after "${start}".`);
  return text.slice(from, to);
}

/**
 * Reads one rate table. The cumulative tax printed in each row ("$2,480 plus 12% of the excess") must equal the tax
 * computed from the bounds, so a misread figure fails here and never reaches a year file.
 */
function ordinaryBrackets(table: string, label: string): OrdinaryBracket[] {
  const text = flat(table);
  const firstMax = dollars(NOT_OVER.exec(text)?.[1] ?? '');
  const lowerBounds = [...text.matchAll(OVER)].map((match) => dollars(match[1]));
  const rates = [...text.matchAll(RATE)].map((match) => Number(match[1]) / 100);
  const printed = [...text.matchAll(TAX_PLUS)].map((match) => ({
    tax: Number(match[1].replaceAll(',', '')),
    rate: Number(match[2]) / 100,
  }));

  if (JSON.stringify(rates) !== JSON.stringify(ORDINARY_RATES))
    throw new Error(`${label}: rates ${rates} are not the seven ordinary rates.`);
  if (lowerBounds.length !== ORDINARY_RATES.length - 1 || lowerBounds[0] !== firstMax) {
    throw new Error(`${label}: the bounds do not line up (${firstMax}, ${lowerBounds}).`);
  }

  const brackets = ORDINARY_RATES.map((rate, index) => ({
    rate,
    min: index === 0 ? 0 : lowerBounds[index - 1],
    max: index === ORDINARY_RATES.length - 1 ? Infinity : lowerBounds[index],
  }));

  let tax = 0;
  brackets.slice(0, -1).forEach((bracket, index) => {
    tax += (bracket.max - bracket.min) * bracket.rate;
    const row = printed[index];
    if (!row || row.rate !== brackets[index + 1].rate || Math.abs(row.tax - tax) > 0.01) {
      throw new Error(
        `${label}: the tax printed for the ${brackets[index + 1].rate} bracket (${row?.tax}) is not ${tax}.`,
      );
    }
  });
  return brackets;
}

function capitalGainsBreakpoints(section: string): Record<FilingStatus, CapitalGainsBreakpoints> {
  const text = flat(section);
  const entries = (Object.keys(CAPITAL_GAINS_ROWS) as FilingStatus[]).map((status) => {
    const match = CAPITAL_GAINS_ROWS[status].exec(text);
    if (!match) throw new Error(`Could not find the capital gains row for ${status}.`);
    return [status, { rate0Max: dollars(match[1]), rate15Max: dollars(match[2]) }] as const;
  });
  return Object.fromEntries(entries) as Record<FilingStatus, CapitalGainsBreakpoints>;
}

/** The four amounts print in the same order as the rate tables. */
function standardDeduction(section: string): Record<FilingStatus, number> {
  const amounts = [...flat(section).matchAll(DOLLARS)].map((match) => dollars(match[1]));
  if (amounts.length !== TABLE_ORDER.length)
    throw new Error(`Expected four standard deduction amounts, found ${amounts}.`);
  return Object.fromEntries(TABLE_ORDER.map((status, index) => [status, amounts[index]])) as Record<
    FilingStatus,
    number
  >;
}

/** Reads the text of a Revenue Procedure that sets the inflation adjustments for a tax year. */
export function parseRevProc(text: string): RevProcFigures {
  const brackets = Object.fromEntries(
    TABLE_ORDER.map((status, index) => [
      status,
      ordinaryBrackets(
        between(text, `TABLE ${index + 1} - Section`, `TABLE ${index + 2} - Section`),
        `Table ${index + 1} (${status})`,
      ),
    ]),
  ) as Record<FilingStatus, OrdinaryBracket[]>;

  return {
    ordinaryBrackets: brackets,
    standardDeduction: standardDeduction(between(text, STANDARD_DEDUCTION_HEADING, '(2) Dependent.')),
    capitalGainsBreakpoints: capitalGainsBreakpoints(between(text, CAPITAL_GAINS_HEADING, '.04 Adoption Credit')),
  };
}

/** The document's own text for each part the figures come from, flattened to one line, for the evidence file. */
export function revProcExcerpts(text: string): {
  tables: Record<FilingStatus, string>;
  standardDeduction: string;
  capitalGains: string;
} {
  const tables = Object.fromEntries(
    TABLE_ORDER.map((status, index) => [
      status,
      flat(between(text, `TABLE ${index + 1} - Section`, `TABLE ${index + 2} - Section`)),
    ]),
  ) as Record<FilingStatus, string>;
  return {
    tables,
    standardDeduction: flat(between(text, STANDARD_DEDUCTION_HEADING, '(2) Dependent.')),
    capitalGains: flat(between(text, CAPITAL_GAINS_HEADING, '.04 Adoption Credit')),
  };
}
