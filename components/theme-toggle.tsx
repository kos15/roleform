"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Dark is the default (Particle is black-first); a member may switch to the
 * light theme, and the choice is kept in this browser. THEME_SCRIPT applies a
 * stored choice in <head> before the body paints, so a light-theme member
 * never sees a black flash.
 */
const KEY = "rf-theme";

/** Runs in <head> before the body paints. Kept tiny and dependency-free. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="light"){document.documentElement.dataset.theme="light"}}catch(e){}`;

type Theme = "dark" | "light";

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    if (theme === "light") localStorage.setItem(KEY, "light");
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the switch still works for this page.
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className={["chip", className].filter(Boolean).join(" ")}
      aria-label={`Switch to the ${next} theme`}
      onClick={() => {
        apply(next);
        setTheme(next);
      }}
    >
      {theme === "dark" ? (
        <Moon className="lucide" strokeWidth={1.75} aria-hidden />
      ) : (
        <Sun className="lucide" strokeWidth={1.75} aria-hidden />
      )}
      <span className="chip-label">{theme === "dark" ? "Dark" : "Light"}</span>
    </button>
  );
}
