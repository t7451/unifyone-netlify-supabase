import { Resend } from "resend";
import { getDb } from "../db";
import { emailSubscribers } from "../../drizzle/schema";
import { eq, and, lt, gt, asc } from "drizzle-orm";
import { emailTemplates } from "./emailTemplates";

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }

  return new Resend(apiKey);
}

function getMissingApiKeyError(scope: "Drip" | "Welcome") {
  return `${scope} email disabled: RESEND_API_KEY is not configured`;
}

/**
 * Drip sequence schedule
 *
 * Each entry: [dripNumber, hoursAfterSubscription, templateKey]
 * Example: [1, 0, "welcome"] = send drip #1 (welcome) immediately (0 hours)
 */
const DRIP_SCHEDULE = [
  [1, 0, "welcome"] as const,
  [2, 48, "platformOverview"] as const,
  [3, 96, "gettingStarted"] as const,
  [4, 168, "successStories"] as const,
  [5, 336, "limitedOffer"] as const,
];

/**
 * Safety limits. These exist so that switching email sending on after a long
 * quiet period (or after a bug) can never send a burst of old emails.
 *
 * - A drip is only sent inside a window that starts when it is due and ends
 *   MAX_HOURS_LATE later. Subscribers who missed the window are skipped, not
 *   caught up.
 * - A subscriber gets at most one drip per run, and at least
 *   MIN_HOURS_BETWEEN_DRIPS apart.
 * - One run sends at most MAX_SENDS_PER_RUN emails.
 */
export const MAX_HOURS_LATE = 72;
export const MIN_HOURS_BETWEEN_DRIPS = 12;
export const MAX_SENDS_PER_RUN = 50;

const HOUR_MS = 60 * 60 * 1000;

type DripCandidate = {
  createdAt: Date;
  dripsCompleted: number;
  lastDripSentAt: Date | null;
};

/**
 * Decide which drip, if any, a subscriber should get right now.
 *
 * Only the next drip in order is considered (dripsCompleted + 1), so a
 * subscriber never receives drip 5 without drips 2-4. Returns null when the
 * next drip is not due yet, was due too long ago, or was sent too recently
 * after the previous one.
 */
export function pickDueDrip(
  subscriber: DripCandidate,
  now: Date = new Date()
): { dripNumber: number; templateKey: keyof typeof emailTemplates } | null {
  const next = DRIP_SCHEDULE.find(([n]) => n === subscriber.dripsCompleted + 1);
  if (!next) return null;
  const [dripNumber, hoursAfter, templateKey] = next;

  const dueAt = subscriber.createdAt.getTime() + hoursAfter * HOUR_MS;
  const lateByMs = now.getTime() - dueAt;
  if (lateByMs < 0) return null;
  if (lateByMs > MAX_HOURS_LATE * HOUR_MS) return null;

  if (
    subscriber.lastDripSentAt &&
    now.getTime() - subscriber.lastDripSentAt.getTime() <
      MIN_HOURS_BETWEEN_DRIPS * HOUR_MS
  ) {
    return null;
  }

  return {
    dripNumber,
    templateKey: templateKey as keyof typeof emailTemplates,
  };
}

/**
 * Send a single drip email
 *
 * Called by the scheduler job. Validates the subscriber, fetches the template,
 * sends via Resend, and updates the dripsCompleted counter.
 */
async function sendDripEmail(
  subscriberId: number,
  dripNumber: number,
  templateKey: keyof typeof emailTemplates
): Promise<{ success: boolean; error?: string }> {
  try {
    const resend = getResendClient();
    if (!resend) {
      const error = getMissingApiKeyError("Drip");
      console.warn(`[Drip] ${error}`);
      return { success: false, error };
    }

    const db = await getDb();
    if (!db) return { success: false, error: "Database connection failed" };

    // Fetch subscriber
    const subscriber = await db
      .select()
      .from(emailSubscribers)
      .where(eq(emailSubscribers.id, subscriberId))
      .limit(1);

    if (!subscriber.length) {
      return { success: false, error: "Subscriber not found" };
    }

    const sub = subscriber[0];

    // Check if already sent (dripsCompleted >= dripNumber)
    if (sub.dripsCompleted >= dripNumber) {
      return { success: false, error: "Drip already sent" };
    }

    // Check if unsubscribed
    if (sub.status !== "subscribed") {
      return { success: false, error: "Subscriber unsubscribed" };
    }

    // Get template
    const template = emailTemplates[templateKey];
    if (!template) {
      return { success: false, error: `Template not found: ${templateKey}` };
    }

    // Send email via Resend
    const result = await resend.emails.send({
      from: "UnifyOne <hello@1commerce.online>",
      to: sub.email,
      subject: template.subject,
      html: template.html,
    });

    if (result.error) {
      console.error(
        `[Drip] Failed to send drip ${dripNumber} to ${sub.email}:`,
        result.error
      );
      return { success: false, error: result.error.message };
    }

    // Update dripsCompleted
    await db
      .update(emailSubscribers)
      .set({
        dripsCompleted: dripNumber,
        lastDripSentAt: new Date(),
      })
      .where(eq(emailSubscribers.id, subscriberId));

    console.log(
      `[Drip] Sent drip ${dripNumber} to ${sub.email} (ID: ${result.data?.id})`
    );
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Drip] Error sending drip ${dripNumber}:`, msg);
    return { success: false, error: msg };
  }
}

/**
 * Process pending drip emails
 *
 * Called hourly by netlify/functions/drip-scheduler-scheduled.mts. Each run
 * looks at recent subscribers and sends each one at most one drip, using the
 * limits above.
 *
 * - Skips subscribers who have unsubscribed or bounced
 * - Returns early (no DB access) when RESEND_API_KEY is not configured
 * - Isolates per-subscriber errors so one failure doesn't abort the batch
 */
export async function processPendingDrips(): Promise<{
  processed: number;
  sent: number;
  errors: number;
}> {
  // Early exit if Resend is not configured — avoid querying DB unnecessarily
  const resendCheck = getResendClient();
  if (!resendCheck) {
    console.warn(
      "[Drip] RESEND_API_KEY is not configured — skipping drip processing. Set the env var to enable email drips."
    );
    return { processed: 0, sent: 0, errors: 0 };
  }

  try {
    const db = await getDb();
    if (!db) {
      console.error("[Drip] Database connection failed");
      return { processed: 0, sent: 0, errors: 0 };
    }

    const now = new Date();
    const lastHoursAfter = Math.max(...DRIP_SCHEDULE.map(([, h]) => h));
    // Anyone older than the last drip plus its window can never be eligible.
    const oldestEligible = new Date(
      now.getTime() - (lastHoursAfter + MAX_HOURS_LATE) * HOUR_MS
    );

    const candidates = await db
      .select()
      .from(emailSubscribers)
      .where(
        and(
          eq(emailSubscribers.status, "subscribed"),
          lt(emailSubscribers.dripsCompleted, DRIP_SCHEDULE.length),
          gt(emailSubscribers.createdAt, oldestEligible)
        )
      )
      .orderBy(asc(emailSubscribers.createdAt))
      .limit(500);

    let sent = 0;
    let errors = 0;
    let processed = 0;

    for (const subscriber of candidates) {
      if (sent >= MAX_SENDS_PER_RUN) {
        console.warn(
          `[Drip] Reached the per-run cap of ${MAX_SENDS_PER_RUN}; the rest wait for the next run`
        );
        break;
      }

      const due = pickDueDrip(subscriber, now);
      if (!due) continue;
      processed++;

      try {
        const result = await sendDripEmail(
          subscriber.id,
          due.dripNumber,
          due.templateKey
        );
        if (result.success) {
          sent++;
        } else {
          errors++;
          console.warn(
            `[Drip] Failed drip ${due.dripNumber} for ${subscriber.email}: ${result.error}`
          );
        }
      } catch (subscriberError) {
        // Isolate per-subscriber errors so one crash doesn't abort the entire batch
        errors++;
        const msg =
          subscriberError instanceof Error
            ? subscriberError.message
            : String(subscriberError);
        console.error(
          `[Drip] Unexpected error processing subscriber ${subscriber.id} (drip ${due.dripNumber}): ${msg}`
        );
      }
    }

    console.log(
      `[Drip] Batch complete — due: ${processed}, sent: ${sent}, errors: ${errors}`
    );
    return { processed, sent, errors };
  } catch (error) {
    console.error("[Drip] Fatal error in processPendingDrips:", error);
    return { processed: 0, sent: 0, errors: 1 };
  }
}

/**
 * Send welcome email immediately when subscriber is captured
 *
 * Called directly from the emailCapture mutation.
 */
export async function sendWelcomeEmail(
  email: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const resend = getResendClient();
    if (!resend) {
      const error = getMissingApiKeyError("Welcome");
      console.warn(`[Welcome] ${error}`);
      return { success: false, error };
    }

    const template = emailTemplates.welcome;

    const result = await resend.emails.send({
      from: "UnifyOne <hello@1commerce.online>",
      to: email,
      subject: template.subject,
      html: template.html,
    });

    if (result.error) {
      console.error(`[Welcome] Failed to send to ${email}:`, result.error);
      return { success: false, error: result.error.message };
    }

    console.log(`[Welcome] Sent to ${email} (ID: ${result.data?.id})`);

    // The welcome email is drip 1. Record it so the scheduler does not send it
    // a second time. Best effort: a failure here must not fail the sign-up.
    try {
      const db = await getDb();
      if (db) {
        await db
          .update(emailSubscribers)
          .set({ dripsCompleted: 1, lastDripSentAt: new Date() })
          .where(
            and(
              eq(emailSubscribers.email, email),
              lt(emailSubscribers.dripsCompleted, 1)
            )
          );
      }
    } catch (markError) {
      console.warn(
        `[Welcome] Sent to ${email} but could not record it: ${
          markError instanceof Error ? markError.message : String(markError)
        }`
      );
    }

    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Welcome] Error:`, msg);
    return { success: false, error: msg };
  }
}
