export interface YearSource {
  notice: string;
  url: string;
}

export interface YearLimits {
  year: number;
  /** 402(g)(1): the most one person can defer to a 401(k) plan in this year. */
  electiveDeferralLimit: number;
  /** 401(a)(17): the most pay that the plan can count. */
  compensationLimit: number;
  /** 414(q)(1)(B): pay in this year above this amount makes an employee an HCE in the next plan year. */
  hceCompThreshold: number;
  /** 414(v)(2)(B)(i): the catch-up limit for age 50 and older. */
  catchUpLimit: number;
  source: YearSource;
}
