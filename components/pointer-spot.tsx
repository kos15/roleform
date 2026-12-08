"use client";

import { useEffect } from "react";

/**
 * Feeds the card spotlight (`.card::before` in globals.css): one document-level
 * listener that writes the mouse position into `--mx`/`--my` on the card under
 * it. Mouse only — touch and pen never light a card, and reduced motion is
 * handled by the CSS (the glow has no transition to remove, only an opacity).
 */
export function PointerSpot() {
  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse") return;
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);
  return null;
}
