import type { QuarterlyEstimate } from "@shared/quarterlyEstimate";
import type { EstimatorForm } from "@/lib/estimatorForm";

const DIRECT_PAY = "https://www.irs.gov/payments/direct-pay";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const whole = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
/** A typed amount, shown with thousands separators. */
const count = (typed: string) =>
  Number(typed.replace(/[$,\s]/g, "")).toLocaleString("en-US");
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

function headline(r: QuarterlyEstimate) {
  if (r.noEstimateNeeded)
    return r.balanceDue > 0
      ? "No estimated payment required"
      : "Nothing to send";
  if (!r.nextDue) return `${whole(r.balanceDue)} due with your return`;
  if (r.payByNextDue === 0) return "You are caught up on estimated payments";
  return `Pay ${whole(r.payByNextDue)} by ${longDate(r.nextDue)}`;
}

function NextSteps({ r }: { r: QuarterlyEstimate }) {
  const rest = r.balanceDue - (r.noEstimateNeeded ? 0 : r.payByNextDue);
  return (
    <div className="flex flex-col gap-3">
      {r.noEstimateNeeded && r.balanceDue === 0 && (
        <p>
          Your withholding and payments already cover the federal tax in this
          estimate.
        </p>
      )}
      {rest > 0 && (
        <p>
          {r.payByNextDue > 0 && !r.noEstimateNeeded ? "The other " : "About "}
          <strong>{whole(rest)}</strong> is due when you file, by April 15,
          2027.
          {r.payByNextDue > 0 &&
            !r.noEstimateNeeded &&
            ` You can also send all ${whole(r.balanceDue)} now.`}
        </p>
      )}
      {!r.noEstimateNeeded && r.behind && (
        <p>
          An earlier 2026 payment date was missed or short, so the IRS may add
          an underpayment penalty. It is not included here. Paying sooner keeps
          it smaller.
        </p>
      )}
      {!r.noEstimateNeeded &&
        r.payByNextDue > 0 &&
        r.nextDue === "2027-01-15" && (
          <p>
            Other option: skip the January payment if you file your 2026 return
            and pay the whole balance by February 1, 2027.
          </p>
        )}
      {r.balanceDue > 0 && (
        <p>
          <a href={DIRECT_PAY} className="text-primary underline">
            Pay with IRS Direct Pay
          </a>{" "}
          (free, from your bank account). Choose estimated tax, Form 1040-ES,
          tax year 2026. UnifyOne does not send any payment.
        </p>
      )}
      <p>
        <strong>This is federal tax only.</strong> Most states, Oregon included,
        tax this income too. Set that aside separately.
      </p>
    </div>
  );
}

function Steps({
  r,
  form,
  earnings,
  expenses,
  withholding,
  paymentsMade,
}: {
  r: QuarterlyEstimate;
  form: EstimatorForm;
  earnings: number;
  expenses: number;
  withholding: number;
  paymentsMade: number;
}) {
  const rows: [string, string, boolean?][] = [
    ["What the apps paid you", money(earnings)],
    [
      `Mileage: ${count(form.milesFirstHalf)} at 72.5¢ and ${count(form.milesSecondHalf)} at 76¢`,
      `− ${money(r.mileageDeduction)}`,
    ],
    ["Other business expenses", `− ${money(expenses)}`],
    ["Business profit", money(r.profit), true],
    ["All income, less half the self-employment tax", money(r.agi)],
    ["Standard deduction", `− ${money(r.standardDeduction)}`],
    ["Tips deduction", `− ${money(r.tipsDeduction)}`],
    ["Business income deduction", `− ${money(r.qbiDeduction)}`],
    ["Taxable income", money(r.taxableIncome), true],
    ["Income tax, after any credits", money(r.incomeTax), true],
    [
      "Self-employment tax (Social Security and Medicare on the profit)",
      money(r.selfEmploymentTax),
      true,
    ],
    ["Total federal tax", money(r.federalTax), true],
    ["Withheld from paychecks", `− ${money(withholding)}`],
    ["Estimated payments already made", `− ${money(paymentsMade)}`],
    ["Still owed for 2026", whole(r.balanceDue), true],
  ];
  return (
    <>
      <h3 className="font-semibold">Why this amount</h3>
      <dl className="space-y-2">
        {rows.map(([label, value, strong]) => (
          <div
            key={label}
            className={`flex justify-between gap-4 border-b pb-2 ${strong ? "font-semibold" : ""}`}
          >
            <dt>{label}</dt>
            <dd className="shrink-0">{value}</dd>
          </div>
        ))}
      </dl>
      {!r.noEstimateNeeded && (
        <p className="text-sm">
          The IRS does not ask for all of it in advance.{" "}
          {r.usedPriorYear
            ? "Your required payments are based on last year's tax, which is the lower of the two tests."
            : "Required payments are 90% of this year's tax, less withholding."}{" "}
          That is {whole(Math.ceil(r.requiredByEstimates))} for 2026.
        </p>
      )}
      {r.qbiNotModeled && (
        <p className="text-sm">
          Your taxable income is above the level where the business income
          deduction has extra limits. None is taken here, so the estimate may be
          high.
        </p>
      )}
    </>
  );
}

export default function EstimateResult({
  result,
  form,
  earnings,
  expenses,
  withholding,
  paymentsMade,
  today,
}: {
  result: QuarterlyEstimate;
  form: EstimatorForm;
  earnings: number;
  expenses: number;
  withholding: number;
  paymentsMade: number;
  today: string;
}) {
  return (
    <section
      className="my-8 rounded-xl border p-5 sm:p-8 flex flex-col gap-5"
      aria-live="polite"
    >
      <p className="text-sm text-muted-foreground">
        2026 federal estimate,{" "}
        {form.status === "mfj" ? "married filing jointly" : "single"}, prepared{" "}
        {longDate(today)}
      </p>
      <h2 className="text-2xl sm:text-3xl font-bold">{headline(result)}</h2>
      <NextSteps r={result} />
      <Steps
        r={result}
        form={form}
        earnings={earnings}
        expenses={expenses}
        withholding={withholding}
        paymentsMade={paymentsMade}
      />
    </section>
  );
}
