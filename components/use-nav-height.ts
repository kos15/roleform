"use client";

import { useEffect } from "react";

/** Publishes the sticky site header's height as `--nav-h`, so what sticks below it tucks under wherever it ends. */
export function useNavHeight() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("header.nav");
    if (!header) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--nav-h", `${Math.round(header.getBoundingClientRect().height)}px`);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(header);
    return () => {
      resize.disconnect();
      root.style.removeProperty("--nav-h");
    };
  }, []);
}
