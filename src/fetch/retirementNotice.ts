const WHITESPACE = /\s+/g;
const SENTENCE_END = /\. (?=[A-Z])/;
// https://agrberg.github.io/rubexper/#%2Fincreased%20from%20%5C%24%28%5B%5Cd%2C%5D%2B%29%20to%20%5C%24%28%5B%5Cd%2C%5D%2B%29%7Cremains%20%5C%24%28%5B%5Cd%2C%5D%2B%29%2F
const CHANGE = /increased from \$([\d,]+) to \$([\d,]+)|remains \$([\d,]+)/;

/** The sentence in the notice that states each limit. A phrase can wrap across lines, so each is matched after flattening. */
const ANCHORS = {
  electiveDeferralLimit: 'The limitation under section 402(g)(1)',
  catchUpLimit: 'The limitation under section 414(v)(2)(B)(i)',
  hceCompThreshold: 'section 414(q)(1)(B)',
  compensationLimit: 'The annual compensation limitation under sections 401(a)(17)',
} as const;

export type RetirementLimit = keyof typeof ANCHORS;

/** What the notice says about one limit: the prior year's amount, and this year's. They are equal when the limit remains. */
export interface LimitChange {
  from: number;
  to: number;
}

export type RetirementFigures = Record<RetirementLimit, LimitChange>;

const dollars = (text: string) => Number(text.replaceAll(',', ''));

function limitChange(flat: string, limit: RetirementLimit): LimitChange {
  const start = flat.indexOf(ANCHORS[limit]);
  if (start === -1) throw new Error(`Could not find the sentence for ${limit}.`);
  const sentence = flat.slice(start + ANCHORS[limit].length).split(SENTENCE_END)[0];
  const match = CHANGE.exec(sentence);
  if (!match) throw new Error(`The sentence for ${limit} says neither "increased from" nor "remains".`);
  if (match[3] !== undefined) return { from: dollars(match[3]), to: dollars(match[3]) };
  return { from: dollars(match[1]), to: dollars(match[2]) };
}

/** Reads the four limits the apps use from the IRS's yearly "Amounts Relating to Retirement Plans" notice. */
export function parseRetirementNotice(text: string): RetirementFigures {
  const flat = text.replace(WHITESPACE, ' ');
  return Object.fromEntries(
    (Object.keys(ANCHORS) as RetirementLimit[]).map((limit) => [limit, limitChange(flat, limit)]),
  ) as RetirementFigures;
}
