/** Form state for the quarterly estimator: parsing and on-device save. */
import {
  MAX_AMOUNT,
  type QuarterlyEstimateInput,
} from "@shared/quarterlyEstimate";

export const STORAGE_KEY = "uo-quarterly-2026";

export const AMOUNT_KEYS = [
  "earnings",
  "tips",
  "milesFirstHalf",
  "milesSecondHalf",
  "expenses",
  "paymentsMade",
  "wages",
  "withholding",
  "spouseWages",
  "otherIncome",
  "credits",
  "priorTax",
  "priorAgi",
] as const;
export type AmountKey = (typeof AMOUNT_KEYS)[number];
export type EstimatorForm = Record<AmountKey, string> & {
  status: "single" | "mfj";
};

export const EMPTY_FORM: EstimatorForm = {
  status: "single",
  ...(Object.fromEntries(AMOUNT_KEYS.map(key => [key, ""])) as Record<
    AmountKey,
    string
  >),
};

export type ParsedForm =
  | { ok: true; input: QuarterlyEstimateInput }
  | { ok: false; field: AmountKey; message: string };

export function parseForm(form: EstimatorForm): ParsedForm {
  const values = {} as Record<AmountKey, number>;
  for (const key of AMOUNT_KEYS) {
    // Accept what people actually type: "$42,000" and "9,000".
    const text = form[key].replace(/[$,\s]/g, "");
    const value = text === "" ? 0 : Number(text);
    if (!Number.isFinite(value) || value < 0 || value > MAX_AMOUNT)
      return {
        ok: false,
        field: key,
        message: "Enter a number from 0 to 10 million.",
      };
    values[key] = value;
  }
  if (form.earnings.trim() === "")
    return {
      ok: false,
      field: "earnings",
      message: "Enter what the apps paid you.",
    };
  if (values.tips > values.earnings)
    return {
      ok: false,
      field: "tips",
      message: "Tips cannot be more than your total earnings.",
    };
  const hasTax = form.priorTax.trim() !== "";
  const hasAgi = form.priorAgi.trim() !== "";
  if (hasTax !== hasAgi)
    return {
      ok: false,
      field: hasTax ? "priorAgi" : "priorTax",
      message: "Enter both of last year's numbers, or leave both blank.",
    };
  const { priorTax, priorAgi, ...amounts } = values;
  return {
    ok: true,
    input: {
      ...amounts,
      status: form.status,
      priorYear: hasTax ? { tax: priorTax, agi: priorAgi } : undefined,
    },
  };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Returns null when nothing usable is saved or storage is blocked. */
export function loadForm(
  getStore: () => Store
): { form: EstimatorForm; savedAt: string } | null {
  try {
    const raw = getStore().getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as {
      form?: Record<string, unknown>;
      savedAt?: unknown;
    };
    if (!data.form || typeof data.savedAt !== "string") return null;
    const form: EstimatorForm = { ...EMPTY_FORM };
    for (const key of AMOUNT_KEYS) {
      const value = data.form[key];
      if (typeof value === "string") form[key] = value;
    }
    if (data.form.status === "mfj") form.status = "mfj";
    return { form, savedAt: data.savedAt };
  } catch {
    return null;
  }
}

export function saveForm(
  getStore: () => Store,
  form: EstimatorForm,
  savedAt: string
) {
  try {
    getStore().setItem(STORAGE_KEY, JSON.stringify({ form, savedAt }));
    return true;
  } catch {
    return false;
  }
}

export function clearForm(getStore: () => Store) {
  try {
    getStore().removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The visitor's own calendar date, YYYY-MM-DD. */
export function localDate(now: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
