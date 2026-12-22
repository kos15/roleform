import { AccountRow } from "@/components/account-row";
import { accountSummary } from "@/lib/services/account/summary";

/**
 * The account row at the top of the mobile sheet.
 *
 * It exists because the header drops the name chip and the role at this width,
 * and "which account am I in, and how much is left" is the first thing a person
 * checks when they open a menu on a phone. Server component so the counts are
 * read on the server and only a sentence reaches the client.
 *
 * Suspended by the caller — a layout that awaits this holds the first paint of
 * every page behind a Clerk read plus two queries.
 */
export async function SheetAccount() {
  const account = await accountSummary();
  return account ? <AccountRow {...account} /> : null;
}
