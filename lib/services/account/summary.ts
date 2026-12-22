import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import type { AccountSummary } from "@/components/account-row";
import { currentRole, initialsOf } from "@/lib/admin/role";
import { cycleCounts } from "@/lib/db/queries/usage";
import { greetingName } from "@/lib/services/account/name";

/** Who this is and what is left of their month, as one row. Null without a session. */
export async function accountSummary(): Promise<AccountSummary | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const [user, role, account] = await Promise.all([
    currentUser(),
    currentRole(userId),
    cycleCounts(userId),
  ]);

  // F33: the profile's name fills a blank account name (greetingName), so a
  // member who signed up with only an email still gets called something.
  const name =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    (await greetingName(userId)) ||
    user?.username ||
    "Add your name";

  const roleLabel = role === "admin" ? "Admin" : "Member";
  // Counts-only pricing: the analyses left (plan + packs), never tokens.
  const analysesLeft =
    account && account.analyses.left !== null ? account.analyses.left + account.analyses.bonusLeft : null;
  const line =
    analysesLeft === null
      ? roleLabel
      : `${roleLabel} · ${analysesLeft} ${analysesLeft === 1 ? "analysis" : "analyses"} left`;

  return { name, initials: initialsOf(name), line };
}
