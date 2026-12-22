"use server";

import { auth } from "@clerk/nextjs/server";
import type { AccountSummary } from "@/components/account-row";
import type { SheetLink } from "@/components/mobile-tabbar";
import { currentRole } from "@/lib/admin/role";
import type { PlanId } from "@/lib/content/pricing";
import { db } from "@/lib/db";
import { settlePlan } from "@/lib/db/queries/plan";
import { accountSummary } from "@/lib/services/account/summary";
import { featureEnabled } from "@/lib/services/features";

/**
 * What a public page shows a member and nobody else. The page itself is cached
 * for every visitor, so these are asked for from the browser afterwards. Both
 * answer null without a session. Data, never markup: a cached page has no
 * module map for components an action sends back, and the call fails.
 */

export interface MemberBarData {
  account: AccountSummary | null;
  jobs: boolean;
  /** Admin's row, sent to an admin only, so the link is never in a member's payload. */
  extraLinks: SheetLink[];
}

export async function memberBar(): Promise<MemberBarData | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const [role, jobs, account] = await Promise.all([currentRole(userId), featureEnabled("jobs"), accountSummary()]);
  return {
    account,
    jobs,
    extraLinks: role === "admin" ? [{ href: "/admin", label: "Admin", hint: "Members, caps and the support inbox" }] : [],
  };
}

/** Settled first (F23, PAY-2), so a lapsed member sees "Go Pro" rather than a stale "Renew". */
export async function memberPlan(): Promise<PlanId | null> {
  const { userId } = await auth();
  if (!userId) return null;
  await settlePlan(userId);
  const user = await db.user.findUnique({ where: { clerkUserId: userId }, select: { plan: true } });
  return user?.plan ?? null;
}
