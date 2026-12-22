"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { MobileTabBar } from "@/components/mobile-tabbar";
import { AccountRow } from "@/components/account-row";
import { memberBar, type MemberBarData } from "@/app/actions/member";

/**
 * The phone tab bar on public pages, for a member only: a bar offering Profile
 * to someone with no account would be chrome writing cheques the account can't
 * cash. The plain bar shows at once; the account row and the switches replace it
 * when the server answers. Asked for only at phone width, where the bar shows.
 */
export function MemberBar() {
  const { isSignedIn, userId } = useAuth();
  const [bar, setBar] = useState<MemberBarData | null>(null);

  useEffect(() => {
    setBar(null);
    if (!userId || !window.matchMedia("(max-width: 860px)").matches) return;
    let current = true;
    memberBar()
      .then((data) => current && setBar(data))
      .catch(() => {}); // The plain bar stays: every link in it works.
    return () => {
      current = false;
    };
  }, [userId]);

  if (!isSignedIn) return null;
  return (
    <MobileTabBar
      jobs={bar?.jobs}
      extraLinks={bar?.extraLinks}
      account={bar?.account ? <AccountRow {...bar.account} /> : null}
    />
  );
}
