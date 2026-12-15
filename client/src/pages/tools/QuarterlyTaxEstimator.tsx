import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import ReadingLayout from "@/components/ReadingLayout";
import PageHead from "@/components/PageHead";
import EstimateResult from "@/components/estimator/EstimateResult";
import "@/components/estimator/estimator.css";
import { SITE_URL } from "@/lib/siteConfig";
import {
  QUARTERLY_FAQS as FAQS,
  QUARTERLY_SOURCES,
  TAX_TOOLS,
} from "@/content/taxTools";
import { reportEstimateCompleted } from "@/lib/toolCompletion";
import {
  EMPTY_FORM,
  clearForm,
  loadForm,
  localDate,
  parseForm,
  saveForm,
  type AmountKey,
  type EstimatorForm,
} from "@/lib/estimatorForm";
import {
  quarterlyEstimate,
  type QuarterlyEstimate,
} from "@shared/quarterlyEstimate";

const meta = TAX_TOOLS["quarterly-tax-estimator"];
const canonical = `${SITE_URL}/tools/quarterly-tax-estimator`;
const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: meta.title,
    description: meta.description,
    url: canonical,
    isAccessibleForFree: true,
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  },
];

type Field = [AmountKey, string, string?];
const DRIVING: Field[] = [
  [
    "earnings",
    "What the apps paid you in 2026 ($)",
    "Every app added together, tips included. Add what you expect for the rest of December.",
  ],
  [
    "tips",
    "Customer tips in that total ($)",
    "Only tips your apps reported on a 1099 or yearly summary. They can lower income tax.",
  ],
  ["milesFirstHalf", "Business miles, January 1 to June 30"],
  [
    "milesSecondHalf",
    "Business miles, July 1 to December 31",
    "The IRS rate changed on July 1, so the two halves are separate.",
  ],
  [
    "expenses",
    "Other business expenses ($)",
    "Phone (business share), tolls, parking, supplies. Not gas, repairs or insurance: the mileage rate already covers them.",
  ],
];
const PAID: Field[] = [
  [
    "paymentsMade",
    "2026 estimated payments you already sent the IRS ($)",
    "Include any 2025 refund you applied to 2026.",
  ],
  [
    "wages",
    "Your W-2 wages in 2026, if you also have a job ($)",
    "Box 1. If you earn near $184,500, use the worksheets instead.",
  ],
  [
    "withholding",
    "Federal income tax withheld from paychecks ($)",
    "For the whole year. Include your spouse's if filing jointly.",
  ],
];
const MORE: Field[] = [
  ["spouseWages", "Spouse's W-2 wages ($)", "Only used when filing jointly."],
  [
    "otherIncome",
    "Other ordinary income ($)",
    "Interest, unemployment, retirement pay. Not capital gains.",
  ],
  [
    "credits",
    "Tax credits you expect ($)",
    "For example, the child tax credit. Entered credits reduce income tax only.",
  ],
  [
    "priorTax",
    "Total tax on your 2025 return ($)",
    "Both 2025 numbers can lower what you must pay now. Total tax, not your refund or balance due.",
  ],
  ["priorAgi", "2025 adjusted gross income ($)"],
];

const inputClass = "w-full border rounded-md p-3 bg-background";
const storage = () => window.localStorage;

type Shown = {
  result: QuarterlyEstimate;
  earnings: number;
  expenses: number;
  withholding: number;
  paymentsMade: number;
  today: string;
};

export default function QuarterlyTaxEstimator() {
  const [form, setForm] = useState<EstimatorForm>(EMPTY_FORM);
  const [shown, setShown] = useState<Shown | null>(null);
  const [error, setError] = useState<{
    field: AmountKey;
    message: string;
  } | null>(null);
  const [note, setNote] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const results = useRef<HTMLDivElement>(null);

  // Read after mount so the server-rendered page and first paint match.
  useEffect(() => {
    const saved = loadForm(storage);
    if (!saved) return;
    setForm(saved.form);
    setHasSaved(true);
    setNote(`Loaded what you saved on ${saved.savedAt}.`);
  }, []);

  useEffect(() => {
    if (shown) results.current?.scrollIntoView({ block: "start" });
  }, [shown]);

  const change = (next: EstimatorForm) => {
    setForm(next);
    setShown(null);
    setError(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseForm(form);
    if (!parsed.ok) {
      setShown(null);
      setError(parsed);
      document.getElementById(parsed.field)?.focus();
      return;
    }
    const today = localDate(new Date());
    const { earnings, expenses, withholding, paymentsMade } = parsed.input;
    setError(null);
    reportEstimateCompleted();
    setShown({
      result: quarterlyEstimate(parsed.input, today),
      earnings,
      expenses,
      withholding,
      paymentsMade,
      today,
    });
  };

  const save = () => {
    const ok = saveForm(storage, form, localDate(new Date()));
    setHasSaved(ok || hasSaved);
    setNote(
      ok
        ? "Saved in this browser only."
        : "This browser would not save it. Print or save a PDF instead."
    );
  };
  const forget = () => {
    if (!clearForm(storage)) return;
    setHasSaved(false);
    change(EMPTY_FORM);
    setNote("Deleted the saved copy and cleared the form.");
  };

  const field = ([key, label, hint]: Field) => (
    <div key={key}>
      <label htmlFor={key} className="block font-medium mb-2">
        {label}
      </label>
      <input
        id={key}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={form[key]}
        aria-invalid={error?.field === key || undefined}
        aria-describedby={
          [hint && `${key}-hint`, error?.field === key && `${key}-error`]
            .filter(Boolean)
            .join(" ") || undefined
        }
        onChange={e => change({ ...form, [key]: e.target.value })}
        className={inputClass}
      />
      {error?.field === key && (
        <p id={`${key}-error`} role="alert" className="text-sm mt-2">
          {error.message}
        </p>
      )}
      {hint && (
        <p id={`${key}-hint`} className="text-sm text-muted-foreground mt-2">
          {hint}
        </p>
      )}
    </div>
  );

  return (
    <ReadingLayout kind="calculator">
      <PageHead
        title={`${meta.title} | UnifyOne`}
        description={meta.description}
        canonical={canonical}
        jsonLd={jsonLd}
      />
      <div className="reading-content estimator">
        <div className="estimator-noprint">
          <header className="mb-8">
            <p className="text-primary text-sm">
              Free, no account · Reviewed December 14, 2026
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold my-4">
              {meta.title}
            </h1>
            <p>
              Enter what you earned and drove. See what to send the IRS by
              January 15, 2027, and why.
            </p>
          </header>
          <form
            noValidate
            className="rounded-xl border bg-card p-5 sm:p-8 flex flex-col gap-6"
            onSubmit={submit}
          >
            <div>
              <label htmlFor="tax-status" className="block font-medium mb-2">
                How you will file
              </label>
              <select
                id="tax-status"
                value={form.status}
                onChange={e =>
                  change({
                    ...form,
                    status: e.target.value as EstimatorForm["status"],
                  })
                }
                className={inputClass}
              >
                <option value="single">Single</option>
                <option value="mfj">Married filing jointly</option>
              </select>
            </div>
            <fieldset className="flex flex-col gap-5">
              <legend className="text-lg font-semibold mb-3">
                Your driving
              </legend>
              {DRIVING.map(field)}
            </fieldset>
            <fieldset className="flex flex-col gap-5">
              <legend className="text-lg font-semibold mb-3">
                Tax already covered
              </legend>
              {PAID.map(field)}
            </fieldset>
            <details className="border rounded-lg p-4">
              <summary className="font-semibold cursor-pointer">
                Last year's tax, spouse, other income and credits
              </summary>
              <div className="flex flex-col gap-5 mt-4">{MORE.map(field)}</div>
            </details>
            <button
              type="submit"
              className="rounded-md bg-primary text-primary-foreground p-3 w-full font-semibold"
            >
              Show what to pay
            </button>
            <p className="text-sm text-muted-foreground">
              The amounts you type stay in your browser.
            </p>
          </form>
        </div>

        <div ref={results}>
          {shown && <EstimateResult form={form} {...shown} />}
        </div>

        <div className="estimator-noprint">
          <div className="flex flex-wrap gap-3 my-6">
            {shown && (
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-md bg-primary text-primary-foreground px-4 py-3"
              >
                Print or save as PDF
              </button>
            )}
            {(shown || hasSaved) && (
              <button
                type="button"
                onClick={save}
                className="rounded-md border px-4 py-3"
              >
                Save on this device
              </button>
            )}
            {hasSaved && (
              <button
                type="button"
                onClick={forget}
                className="rounded-md border px-4 py-3"
              >
                Delete saved copy
              </button>
            )}
          </div>
          <p role="status" className="text-sm">
            {note}
          </p>
          <aside
            className="rounded-xl border p-5 my-8 text-sm flex flex-col gap-2"
            aria-label="What this covers"
          >
            <strong>What this covers</strong>
            <p>
              2026 federal tax for one self-employed person, single or married
              filing jointly, taking the standard deduction. It is an estimate,
              not a tax return.
            </p>
            <p>
              Not included: state and local tax, dependents unless you enter
              credits, business losses, itemizing, head of household, two
              self-employed spouses, capital gains, and the overtime, senior and
              car-loan interest deductions. For those, use the IRS worksheets or
              a preparer.
            </p>
          </aside>
          <section className="my-10 flex flex-col gap-5">
            <h2 className="text-xl font-semibold">Common questions</h2>
            {FAQS.map(({ q, a }) => (
              <div key={q}>
                <h3 className="font-semibold">{q}</h3>
                <p className="text-muted-foreground">{a}</p>
              </div>
            ))}
          </section>
          <section className="my-8">
            <h2 className="text-xl font-semibold mb-3">Official sources</h2>
            <ul className="space-y-3">
              {QUARTERLY_SOURCES.map(s => (
                <li key={s.url}>
                  <a href={s.url} className="text-primary underline">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <p className="my-8">
            <Link href="/tools" className="text-primary underline">
              All free tools
            </Link>{" "}
            ·{" "}
            <Link
              href="/tools/mileage-deduction-calculator"
              className="text-primary underline"
            >
              Mileage deduction
            </Link>{" "}
            ·{" "}
            <Link href="/gig-taxes" className="text-primary underline">
              Tax guidance
            </Link>
          </p>
        </div>
      </div>
    </ReadingLayout>
  );
}
