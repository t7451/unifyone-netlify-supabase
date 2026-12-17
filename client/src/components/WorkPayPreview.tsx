import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import {
  parseWorkAmount,
  stageWorkPayDraft,
  WORK_INPUT_MAXIMUM,
} from "@/lib/workProfitForm";
import {
  calculateWorkProfit,
  DEFAULT_PROFIT_SETTINGS,
} from "@shared/workProfit";

const FULL_CALCULATOR = "/tools/gig-hourly-rate";
const EMPTY = { earnings: "", hours: "", otherCosts: "" };
const EXAMPLE = { earnings: "96", hours: "4", otherCosts: "18" };
const MIN_HOURS = 0.01;
const FIELDS = [
  { key: "earnings", label: "Payout ($)", min: 0 },
  { key: "hours", label: "Hours worked", min: MIN_HOURS },
  { key: "otherCosts", label: "Work costs ($)", min: 0 },
] as const;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function WorkPayPreview() {
  const headingId = useId();
  const [, navigate] = useLocation();
  const [figures, setFigures] = useState(EMPTY);
  const [example, setExample] = useState(false);
  const earnings = parseWorkAmount(figures.earnings);
  const hours = parseWorkAmount(figures.hours, WORK_INPUT_MAXIMUM.hours);
  const otherCosts = parseWorkAmount(figures.otherCosts || "0");
  const result =
    earnings !== null &&
    hours !== null &&
    hours >= MIN_HOURS &&
    otherCosts !== null
      ? calculateWorkProfit(
          { earnings, hours, miles: 0, otherCosts },
          { ...DEFAULT_PROFIT_SETTINGS, taxReservePercent: 0 }
        )
      : null;
  const hasFigures = Object.values(figures).some(Boolean);
  const invalidFields = {
    earnings: figures.earnings !== "" && earnings === null,
    hours: figures.hours !== "" && (hours === null || hours < MIN_HOURS),
    otherCosts: figures.otherCosts !== "" && otherCosts === null,
  };
  const hasInvalidFields = Object.values(invalidFields).some(Boolean);

  return (
    <section
      id="work-pay-preview"
      className="work-pay-preview"
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <div className="work-pay-inputs">
        <h2 id={headingId}>Try the pay calculator</h2>
        <p>Enter one shift or job to see its hourly pay after costs.</p>
        <div className="work-pay-fields">
          {FIELDS.map(({ key, label, min }) => (
            <label key={key}>
              {label}
              <Input
                type="number"
                inputMode="decimal"
                min={min}
                max={WORK_INPUT_MAXIMUM[key]}
                step="any"
                required={key !== "otherCosts"}
                value={figures[key]}
                aria-invalid={invalidFields[key] || undefined}
                aria-describedby={`${headingId}-hint`}
                onChange={event =>
                  setFigures({ ...figures, [key]: event.target.value })
                }
              />
            </label>
          ))}
        </div>
        <p id={`${headingId}-hint`} className="work-pay-hint">
          {hasInvalidFields
            ? "Enter nonnegative amounts within the fields’ limits and at least 0.01 hours."
            : "Include waiting time and work expenses. Blank costs count as $0."}
        </p>
        <div className="work-pay-actions">
          {hasFigures ? (
            <button
              type="button"
              onClick={() => {
                setFigures(EMPTY);
                setExample(false);
              }}
            >
              {example ? "Clear example" : "Clear figures"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFigures(EXAMPLE);
                setExample(true);
              }}
            >
              Try an example
            </button>
          )}
        </div>
      </div>
      <div className="work-pay-result">
        <p>
          {example ? "Example · Before taxes" : "After costs · Before taxes"}
        </p>
        <output aria-live="polite" aria-atomic="true">
          {result?.hourly != null ? (
            <>
              <strong>{usd.format(result.hourly)}</strong> <span>/ hour</span>
              <small>{usd.format(result.operatingProfit)} after costs</small>
            </>
          ) : (
            <span>Enter your payout and hours to see a result.</span>
          )}
        </output>
        {result ? (
          <button
            type="button"
            className="work-pay-continue"
            onClick={() =>
              navigate(FULL_CALCULATOR, {
                state: stageWorkPayDraft({
                  ...figures,
                  otherCosts: figures.otherCosts || "0",
                  example,
                }),
              })
            }
          >
            Compare with another job <ArrowRight size={17} aria-hidden="true" />
          </button>
        ) : (
          <Link href={FULL_CALCULATOR} className="work-pay-continue">
            Open full calculator <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}
