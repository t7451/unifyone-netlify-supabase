import { describe, expect, it } from "vitest";
import {
  EMPTY_FORM,
  STORAGE_KEY,
  clearForm,
  loadForm,
  localDate,
  parseForm,
  saveForm,
} from "./estimatorForm";

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    store: () => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    }),
  };
}
const blocked = () => {
  throw new Error("SecurityError");
};

describe("parseForm", () => {
  it("treats blanks as zero and accepts typed money", () => {
    const parsed = parseForm({ ...EMPTY_FORM, earnings: "$42,000" });
    expect(parsed).toMatchObject({
      ok: true,
      input: { earnings: 42_000, tips: 0, priorYear: undefined },
    });
  });

  it.each([
    [{}, "earnings"],
    [{ earnings: "abc" }, "earnings"],
    [{ earnings: "100", expenses: "-5" }, "expenses"],
    [{ earnings: "100", tips: "101" }, "tips"],
    [{ earnings: "100", priorTax: "5" }, "priorAgi"],
    [{ earnings: "100", priorAgi: "5" }, "priorTax"],
  ])("points at the field that is wrong: %o", (change, field) => {
    expect(parseForm({ ...EMPTY_FORM, ...change })).toMatchObject({
      ok: false,
      field,
    });
  });

  it("keeps a zero prior year", () => {
    const parsed = parseForm({
      ...EMPTY_FORM,
      earnings: "100",
      priorTax: "0",
      priorAgi: "0",
    });
    expect(parsed).toMatchObject({ input: { priorYear: { tax: 0, agi: 0 } } });
  });
});

describe("on-device save", () => {
  const form = { ...EMPTY_FORM, status: "mfj" as const, earnings: "5000" };

  it("round-trips and clears", () => {
    const { store, data } = memoryStore();
    expect(saveForm(store, form, "2026-12-14")).toBe(true);
    expect(loadForm(store)).toEqual({ form, savedAt: "2026-12-14" });
    expect(clearForm(store)).toBe(true);
    expect(data.size).toBe(0);
  });

  it("ignores damaged data", () => {
    const { store, data } = memoryStore();
    data.set(STORAGE_KEY, "{not json");
    expect(loadForm(store)).toBeNull();
    data.set(STORAGE_KEY, JSON.stringify({ form: { earnings: 7 } }));
    expect(loadForm(store)).toBeNull();
  });

  it("does not throw when storage is blocked", () => {
    expect(loadForm(blocked)).toBeNull();
    expect(saveForm(blocked, form, "2026-12-14")).toBe(false);
    expect(clearForm(blocked)).toBe(false);
  });
});

it("formats the local calendar date", () => {
  expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
});
