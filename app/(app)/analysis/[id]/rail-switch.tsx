"use client";

import { usePathname } from "next/navigation";
import { railTab, type RailTab } from "@/lib/domain/context-rail";

/**
 * Picks the block that belongs to the section in front of you. The layout
 * renders every block on the server; this only chooses which one shows, so a
 * tab change costs no extra request.
 */
export function RailSwitch({ blocks }: { blocks: Partial<Record<RailTab, React.ReactNode>> }) {
  const tab = railTab(usePathname());
  return tab ? <>{blocks[tab] ?? null}</> : null;
}

/** Hides a shared block on the one section where it is already the lead. */
export function RailUnless({ tab, children }: { tab: RailTab; children: React.ReactNode }) {
  return railTab(usePathname()) === tab ? null : <>{children}</>;
}
