/**
 * 2026 quarterly estimate for a gig driver: earnings and miles in, one payment
 * out. Builds on publicTax2026 and adds the two deductions a driver would
 * otherwise have to work out alone. Sources reviewed December 14, 2026:
 * - https://www.irs.gov/pub/irs-pdf/f1040es.pdf (worksheet, $1,000 test, dates)
 * - https://www.irs.gov/newsroom/working-families-tax-cuts-individuals-and-workers
 *   (tips: $25,000 cap, limited to net income, phaseout over $150k/$300k)
 * - https://www.irs.gov/pub/irs-drop/rp-25-32.pdf (QBI threshold, $400 minimum)
 * - https://www.irs.gov/instructions/i8995 (deducted tips are not QBI)
 * - https://www.irs.gov/tax-professionals/standard-mileage-rates
 */
import { calculateBusinessMileageDeductionCents } from "./mileageRates";
import {
  STANDARD_DEDUCTION,
  selfEmployment2026,
  taxPlan2026,
  type FilingStatus2026,
} from "./publicTax2026";

export const TIPS_DEDUCTION_CAP = 25_000;
export const TIPS_PHASEOUT_START = { single: 150_000, mfj: 300_000 };
export const QBI_THRESHOLD = { single: 201_750, mfj: 403_500 };
export const QBI_MINIMUM = { deduction: 400, income: 1_000 };
export const INSTALLMENT_DATES = [
  "2026-04-15",
  "2026-06-15",
  "2026-09-15",
  "2027-01-15",
] as const;
export const FILING_DEADLINE = "2027-04-15";
export const MAX_AMOUNT = 10_000_000;

export interface QuarterlyEstimateInput {
  status: FilingStatus2026;
  /** Total app payouts for 2026, tips included. */
  earnings: number;
  /** The part of earnings that was customer tips reported on a 1099. */
  tips: number;
  milesFirstHalf: number;
  milesSecondHalf: number;
  expenses: number;
  /** This driver's own W-2 wages. */
  wages: number;
  spouseWages: number;
  otherIncome: number;
  withholding: number;
  credits: number;
  paymentsMade: number;
  priorYear?: { tax: number; agi: number };
}

export function tipsDeduction2026(
  tips: number,
  businessIncome: number,
  magi: number,
  status: FilingStatus2026
) {
  const capped = Math.min(tips, TIPS_DEDUCTION_CAP, businessIncome);
  const over = Math.max(0, magi - TIPS_PHASEOUT_START[status]);
  return Math.max(0, capped - Math.floor(over / 1_000) * 100);
}

/** Zero above the threshold, where the limits are not modeled. */
export function qbiDeduction2026(
  qbi: number,
  taxableBeforeQbi: number,
  status: FilingStatus2026
) {
  if (qbi <= 0 || taxableBeforeQbi > QBI_THRESHOLD[status]) return 0;
  const regular = Math.min(qbi * 0.2, taxableBeforeQbi * 0.2);
  return qbi >= QBI_MINIMUM.income
    ? Math.max(regular, QBI_MINIMUM.deduction)
    : regular;
}

export type PaymentTiming = {
  /** The next estimated-payment date, or null once all four have passed. */
  nextDue: (typeof INSTALLMENT_DATES)[number] | null;
  /** Dollars to send by nextDue to be caught up on the required payments. */
  payByNextDue: number;
  /** True when an earlier installment looks short, so a penalty may apply. */
  behind: boolean;
};

/** `today` is a calendar date, YYYY-MM-DD. */
export function paymentTiming(
  requiredTotal: number,
  paymentsMade: number,
  today: string
): PaymentTiming {
  const index = INSTALLMENT_DATES.findIndex(date => date >= today);
  const installments = index === -1 ? 4 : index;
  const dueByPreviousDates = (requiredTotal * installments) / 4;
  const behind = dueByPreviousDates - paymentsMade >= 1;
  if (index === -1) return { nextDue: null, payByNextDue: 0, behind };
  const cumulative = (requiredTotal * (index + 1)) / 4;
  return {
    nextDue: INSTALLMENT_DATES[index],
    payByNextDue: Math.ceil(Math.max(0, cumulative - paymentsMade)),
    behind,
  };
}

export function quarterlyEstimate(
  input: QuarterlyEstimateInput,
  today: string
) {
  const amounts = [
    input.earnings,
    input.tips,
    input.milesFirstHalf,
    input.milesSecondHalf,
    input.expenses,
    input.wages,
    input.spouseWages,
    input.otherIncome,
    input.withholding,
    input.credits,
    input.paymentsMade,
    input.priorYear?.tax ?? 0,
    input.priorYear?.agi ?? 0,
  ];
  if (!amounts.every(v => Number.isFinite(v) && v >= 0 && v <= MAX_AMOUNT))
    throw new RangeError("Enter amounts from 0 to 10 million.");
  if (input.tips > input.earnings)
    throw new RangeError("Tips cannot be more than total earnings.");

  const { status } = input;
  const spouseWages = status === "mfj" ? input.spouseWages : 0;
  const mileageDeduction =
    (calculateBusinessMileageDeductionCents(
      input.milesFirstHalf,
      "2026-01-01"
    ) +
      calculateBusinessMileageDeductionCents(
        input.milesSecondHalf,
        "2026-07-01"
      )) /
    100;
  const profit = Math.max(
    0,
    input.earnings - mileageDeduction - input.expenses
  );
  const householdWages = input.wages + spouseWages;
  const otherIncome = householdWages + input.otherIncome;
  const se = selfEmployment2026(profit, input.wages, householdWages, status);
  const agi = Math.max(0, profit + otherIncome - se.deductibleHalf);
  const businessIncome = Math.max(0, profit - se.deductibleHalf);
  const tipsDeduction = tipsDeduction2026(
    input.tips,
    businessIncome,
    agi,
    status
  );
  const taxableBeforeQbi = Math.max(
    0,
    agi - STANDARD_DEDUCTION[status] - tipsDeduction
  );
  const qbiDeduction = qbiDeduction2026(
    businessIncome - tipsDeduction,
    taxableBeforeQbi,
    status
  );
  const plan = taxPlan2026({
    status,
    profit,
    otherIncome,
    ownSocialSecurityWages: input.wages,
    householdMedicareWages: householdWages,
    incomeAdjustments: 0,
    additionalDeductions: tipsDeduction + qbiDeduction,
    nonrefundableCredits: input.credits,
    refundableCredits: 0,
    withholding: input.withholding,
    paymentsMade: input.paymentsMade,
    stateLocalReserve: 0,
    priorYear: input.priorYear,
  });
  return {
    mileageDeduction,
    profit,
    selfEmploymentTax: plan.regularSE + plan.additionalMedicare,
    deductibleHalf: plan.deductibleHalf,
    agi: plan.agi,
    standardDeduction: STANDARD_DEDUCTION[status],
    tipsDeduction,
    qbiDeduction,
    qbiNotModeled: taxableBeforeQbi > QBI_THRESHOLD[status],
    taxableIncome: plan.taxableIncome,
    incomeTax: Math.max(0, plan.incomeTax - input.credits),
    federalTax: plan.federalTax,
    balanceDue: Math.ceil(plan.remainingFederal),
    requiredByEstimates: plan.estimatedPayments,
    noEstimateNeeded: plan.estimatedPayments === 0,
    usedPriorYear:
      !!input.priorYear && plan.annualTarget < plan.federalTax * 0.9,
    ...paymentTiming(plan.estimatedPayments, input.paymentsMade, today),
  };
}

export type QuarterlyEstimate = ReturnType<typeof quarterlyEstimate>;
