import { TRPCError } from "@trpc/server";
import crypto from "crypto";
import { creditTransactions } from "../../../drizzle/schema";
import * as repo from "./referral.repo";

// Credit award amounts. Redemption is not implemented: nothing applies a
// discount in Stripe yet, so do not add a path that deducts credits until it does.
const CREDIT_AWARDS = {
  referral_click: 0, // no credits for clicks alone
  referral_signup: 500, // 500 credits when referred user signs up
  referral_conversion: 2000, // 2000 credits when referred user pays
  social_share_twitter: 50,
  social_share_instagram: 60,
  social_share_linkedin: 75,
  social_share_facebook: 50,
  social_share_tiktok: 60,
};

async function awardCredits(
  db: repo.Db,
  userId: number,
  amount: number,
  source: (typeof creditTransactions.$inferInsert)["source"],
  description: string,
  referralId?: number,
  socialPostId?: number
) {
  if (amount <= 0) return;

  // Get current balance
  const currentBalance = await repo.getUserCreditBalance(db, userId);
  const newBalance = currentBalance + amount;

  // Update user balance
  await repo.setUserCreditBalance(db, userId, newBalance);

  // Record transaction
  await repo.insertCreditTransaction(db, {
    userId,
    amount,
    type: "earned",
    source,
    description,
    balanceAfter: newBalance,
    referralId,
    socialPostId,
  });
}

export async function getMyCode(userId: number) {
  const db = await repo.requireDb();

  // Check if user already has a referral code
  const user = await repo.getUserReferralInfo(db, userId);

  if (user?.referralCode) {
    return {
      referralCode: user.referralCode,
      creditBalance: user.creditBalance ?? 0,
    };
  }

  // Generate a new unique code
  const code = crypto.randomBytes(6).toString("hex").toUpperCase();
  await repo.setReferralCode(db, userId, code);

  return { referralCode: code, creditBalance: 0 };
}

export async function trackClick(input: {
  referralCode: string;
  platform?: string;
}) {
  const db = await repo.requireDb();

  // Find the referrer
  const referrer = await repo.findUserByReferralCode(db, input.referralCode);

  if (!referrer) return { success: false };

  // Create or update referral record
  await repo.insertReferral(db, {
    referrerId: referrer.id,
    referralCode: input.referralCode,
    platform: input.platform,
    utmSource: input.platform ?? "direct",
    status: "clicked",
    clickCount: 1,
  });

  return { success: true };
}

export async function recordSignup(
  user: { id: number; email?: string | null; name?: string | null },
  input: { referralCode: string }
) {
  const db = await repo.requireDb();

  const referrer = await repo.findUserByReferralCode(db, input.referralCode);

  if (!referrer || referrer.id === user.id) return { success: false };

  // Update referral status
  const existing = await repo.findReferralByCodeAndReferrer(
    db,
    input.referralCode,
    referrer.id
  );

  if (existing.length > 0) {
    await repo.updateReferralOnSignup(db, existing[0].id, {
      status: "signed_up",
      referredUserId: user.id,
      referredEmail: user.email ?? undefined,
    });

    // Award signup credits to referrer
    await awardCredits(
      db,
      referrer.id,
      CREDIT_AWARDS.referral_signup,
      "referral_signup",
      `${user.name ?? "A new user"} signed up using your referral link`,
      existing[0].id
    );
  }

  return { success: true };
}

/**
 * Share rewards are switched off. Opening a share window cannot be verified as
 * a published post, so awarding credits for it could be farmed by repeating the
 * call. Bring this back only with a way to confirm the post exists.
 */
export async function awardSocialShare(
  _userId: number,
  _input: {
    platform: "twitter" | "instagram" | "linkedin" | "facebook" | "tiktok";
    postId?: number;
  }
): Promise<{ creditsAwarded: number }> {
  throw new TRPCError({
    code: "PRECONDITION_FAILED",
    message: "Share rewards are paused. Referral signups still earn credits.",
  });
}

export async function getBalance(userId: number) {
  const db = await repo.requireDb();
  const creditBalance = await repo.getUserBalance(db, userId);
  return { creditBalance };
}

export async function getTransactions(userId: number, limit: number) {
  const db = await repo.requireDb();
  return repo.listTransactions(db, userId, limit);
}

export async function getStats(userId: number) {
  const db = await repo.requireDb();

  const myReferrals = await repo.listReferralsByReferrer(db, userId);

  const totalClicks = myReferrals.reduce(
    (sum, r) => sum + (r.clickCount ?? 0),
    0
  );
  const signups = myReferrals.filter(
    r => r.status === "signed_up" || r.status === "converted"
  ).length;
  const conversions = myReferrals.filter(r => r.status === "converted").length;
  const totalCreditsEarned = myReferrals.reduce(
    (sum, r) => sum + (r.creditsAwarded ?? 0),
    0
  );

  const user = await repo.getUserBalanceAndCode(db, userId);

  return {
    referralCode: user?.referralCode ?? null,
    creditBalance: user?.creditBalance ?? 0,
    totalClicks,
    signups,
    conversions,
    totalCreditsEarned,
    referrals: myReferrals.slice(0, 20),
  };
}
