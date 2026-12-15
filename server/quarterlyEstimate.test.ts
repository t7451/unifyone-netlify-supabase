import { describe, expect, it } from "vitest";
import {
  paymentTiming,
  qbiDeduction2026,
  quarterlyEstimate,
  tipsDeduction2026,
  type QuarterlyEstimateInput,
} from "../shared/quarterlyEstimate";

const driver: QuarterlyEstimateInput = {
  status: "single",
  earnings: 42_000,
  tips: 6_000,
  milesFirstHalf: 9_000,
  milesSecondHalf: 9_000,
  expenses: 800,
  wages: 0,
  spouseWages: 0,
  otherIncome: 0,
  withholding: 0,
  credits: 0,
  paymentsMade: 0,
};
const TODAY = "2026-12-14";

describe("quarterly estimate: a full-time driver", () => {
  const r = quarterlyEstimate(driver, TODAY);

  it("uses both 2026 mileage rates", () => {
    // 9,000 x $0.725 + 9,000 x $0.76
    expect(r.mileageDeduction).toBe(13_365);
    expect(r.profit).toBe(27_835);
  });

  it("works the tax through by hand", () => {
    // SE: 27,835 x 0.9235 x 0.153
    expect(r.selfEmploymentTax).toBeCloseTo(3932.96, 2);
    expect(r.tipsDeduction).toBe(6_000);
    // QBI is limited by taxable income: 3,768.52 x 20%
    expect(r.qbiDeduction).toBeCloseTo(753.7, 2);
    expect(r.taxableIncome).toBeCloseTo(3014.82, 2);
    expect(r.incomeTax).toBeCloseTo(301.48, 2);
    expect(r.federalTax).toBeCloseTo(4234.44, 2);
    expect(r.balanceDue).toBe(4235);
  });

  it("asks for 90% of this year by January 15", () => {
    expect(r.nextDue).toBe("2027-01-15");
    expect(r.payByNextDue).toBe(3811);
    expect(r.behind).toBe(true);
    expect(r.usedPriorYear).toBe(false);
  });

  it("asks for less when last year's tax was lower", () => {
    const lower = quarterlyEstimate(
      { ...driver, priorYear: { tax: 2_000, agi: 30_000 } },
      TODAY
    );
    expect(lower.payByNextDue).toBe(2_000);
    expect(lower.usedPriorYear).toBe(true);
    expect(lower.balanceDue).toBe(4235);
  });

  it("uses 110% of last year above $150,000 AGI", () => {
    const high = quarterlyEstimate(
      { ...driver, priorYear: { tax: 2_000, agi: 160_000 } },
      TODAY
    );
    expect(high.payByNextDue).toBe(2_200);
  });

  it("asks for nothing when last year had no tax", () => {
    const none = quarterlyEstimate(
      { ...driver, priorYear: { tax: 0, agi: 0 } },
      TODAY
    );
    expect(none.noEstimateNeeded).toBe(true);
    expect(none.payByNextDue).toBe(0);
  });

  it("subtracts payments already made", () => {
    const paid = quarterlyEstimate({ ...driver, paymentsMade: 3_000 }, TODAY);
    expect(paid.payByNextDue).toBe(811);
    expect(paid.balanceDue).toBe(1235);
  });
});

describe("quarterly estimate: edges", () => {
  it("needs no estimated payment under $1,000 owed", () => {
    const small = quarterlyEstimate(
      { ...driver, earnings: 8_000, tips: 0 },
      TODAY
    );
    expect(small.profit).toBe(0);
    expect(small.federalTax).toBe(0);
    expect(small.noEstimateNeeded).toBe(true);
  });

  it("lets a W-2 job's withholding cover the bill", () => {
    const covered = quarterlyEstimate(
      { ...driver, wages: 30_000, withholding: 20_000 },
      TODAY
    );
    expect(covered.payByNextDue).toBe(0);
    expect(covered.balanceDue).toBe(0);
  });

  it("ignores spouse wages for a single filer", () => {
    expect(
      quarterlyEstimate({ ...driver, spouseWages: 90_000 }, TODAY).federalTax
    ).toBeCloseTo(4234.44, 2);
  });

  it("rejects impossible input", () => {
    expect(() => quarterlyEstimate({ ...driver, tips: 50_000 }, TODAY)).toThrow(
      /Tips/
    );
    expect(() => quarterlyEstimate({ ...driver, expenses: -1 }, TODAY)).toThrow(
      RangeError
    );
    expect(() =>
      quarterlyEstimate({ ...driver, earnings: Number.NaN }, TODAY)
    ).toThrow(RangeError);
  });
});

describe("tips and business income deductions", () => {
  it("caps tips at $25,000 and at business income", () => {
    expect(tipsDeduction2026(40_000, 90_000, 100_000, "single")).toBe(25_000);
    expect(tipsDeduction2026(9_000, 5_000, 20_000, "single")).toBe(5_000);
  });

  it("phases tips out by $100 per full $1,000 over the line", () => {
    expect(tipsDeduction2026(10_000, 160_000, 160_999, "single")).toBe(9_000);
    expect(tipsDeduction2026(10_000, 160_000, 160_999, "mfj")).toBe(10_000);
  });

  it("applies the $400 minimum only from $1,000 of business income", () => {
    expect(qbiDeduction2026(1_200, 500, "single")).toBe(400);
    expect(qbiDeduction2026(900, 500, "single")).toBe(100);
    expect(qbiDeduction2026(300_000, 250_000, "single")).toBe(0);
  });
});

describe("payment timing", () => {
  it("is cumulative at each date", () => {
    expect(paymentTiming(4_000, 0, "2026-04-01")).toEqual({
      nextDue: "2026-04-15",
      payByNextDue: 1_000,
      behind: false,
    });
    expect(paymentTiming(4_000, 1_000, "2026-09-15")).toEqual({
      nextDue: "2026-09-15",
      payByNextDue: 2_000,
      behind: true,
    });
  });

  it("has no estimate date after January 15, 2027", () => {
    expect(paymentTiming(4_000, 0, "2027-01-16")).toEqual({
      nextDue: null,
      payByNextDue: 0,
      behind: true,
    });
  });
});
