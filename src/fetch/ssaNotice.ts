const WHITESPACE = /\s+/g;
const WAGE_BASE = /OASDI contribution and benefit base is \$([\d,]+) for remuneration paid in (\d{4})/;
const CURRENT_BASE = /the current base \(\$([\d,]+)\)/;

export interface SsaWageBase {
  year: number;
  wageBase: number;
  /** The base the notice names as current, which is the previous year's wage base. */
  currentBase: number;
}

const dollars = (text: string) => Number(text.replaceAll(',', ''));

/** Reads the Social Security wage base from the SSA's yearly "Cost-of-Living Increase and Other Determinations" notice. */
export function parseSsaNotice(text: string): SsaWageBase {
  const flat = text.replace(WHITESPACE, ' ');
  const base = WAGE_BASE.exec(flat);
  const current = CURRENT_BASE.exec(flat);
  if (!base) throw new Error('Could not find the OASDI contribution and benefit base.');
  if (!current) throw new Error('Could not find the current base the notice compares against.');
  return { year: Number(base[2]), wageBase: dollars(base[1]), currentBase: dollars(current[1]) };
}
