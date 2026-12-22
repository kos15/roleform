"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { memberPlan } from "@/app/actions/member";
import { PlanCheckout } from "@/components/plan-checkout";
import { Tag } from "@/components/ui";
import type { PlanId } from "@/lib/content/pricing";

/**
 * The parts of /pricing that depend on who is looking and how they got here.
 * The page is cached for everyone, so a visitor's version arrives first: every
 * card shows its ordinary button until the member's plan is known.
 */
const MemberPlan = createContext<{ planId: PlanId | null; code?: string; reload: () => void }>({
  planId: null,
  reload: () => {},
});

export function MemberPlanProvider({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [code, setCode] = useState<string>();

  const viewer = useRef(userId);
  viewer.current = userId;
  const reload = useCallback(() => {
    // Unknown reads as the ordinary button, and so does an answer for someone who has since signed out.
    memberPlan().then((plan) => viewer.current === userId && setPlanId(plan), () => {});
  }, [userId]);

  useEffect(() => {
    if (userId) reload();
    else setPlanId(null);
  }, [userId, reload]);

  // `?coupon=` is the name most shared links use; `?promo=` is ours. Same field.
  // Read here, not on the server: a page that reads its query is never cached.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const value = query.get("promo") ?? query.get("coupon");
    if (value && value.length <= 24) setCode(value);
  }, []);

  return (
    <MemberPlan.Provider value={{ planId, code, reload }}>
      <div>{children}</div>
    </MemberPlan.Provider>
  );
}

export function YourPlanTag({ planId }: { planId: PlanId }) {
  if (useContext(MemberPlan).planId !== planId) return null;
  return (
    <Tag tone="outline" className="ml-auto min-h-[30px] font-extrabold">
      Your plan
    </Tag>
  );
}

export function PlanButton({
  cta,
  ...plan
}: {
  planId: PlanId;
  planName: string;
  listPrice: string;
  cta: string;
  variant: "primary" | "secondary";
}) {
  const { planId, code, reload } = useContext(MemberPlan);
  return (
    <PlanCheckout
      // The code arrives after the first paint; a new key opens the field with it filled in.
      key={code ?? ""}
      {...plan}
      label={planId === plan.planId ? `Renew ${plan.planName}` : cta}
      initialCode={code}
      onStarted={reload}
    />
  );
}
