export const WORK_INPUT_MAXIMUM = {
  earnings: 1_000_000_000,
  hours: 1_000_000,
  miles: 10_000_000,
  otherCosts: 1_000_000_000,
};

export function parseWorkAmount(
  value: string,
  maximum = WORK_INPUT_MAXIMUM.earnings
) {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= maximum
    ? number
    : null;
}

export type WorkPayDraft = {
  earnings: string;
  hours: string;
  otherCosts: string;
  example: boolean;
};

let latestPreview: { id: string; draft: WorkPayDraft } | undefined;

// History carries only an ID. The figures are kept in memory for this page load.
export function stageWorkPayDraft(draft: WorkPayDraft) {
  latestPreview = { id: crypto.randomUUID(), draft };
  return { workPayPreviewId: latestPreview.id };
}

export function readWorkPayDraft(state: unknown): WorkPayDraft | undefined {
  if (
    latestPreview &&
    state &&
    typeof state === "object" &&
    "workPayPreviewId" in state &&
    state.workPayPreviewId === latestPreview.id
  ) {
    return latestPreview.draft;
  }
}
