import { Monitor } from "lucide-react";
import { cn } from "@/lib/shared/utils";

/** Said before someone starts on a phone, not after they have fought the keyboard. */
export function DesktopNote({ className }: { className?: string }) {
  return (
    <p
      role="note"
      className={cn(
        "flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-[var(--color-bg-sunken)] px-3.5 py-2.5 text-sm text-[var(--color-text-muted)]",
        className,
      )}
    >
      <Monitor className="lucide mt-0.5 h-4 w-4 flex-none text-[var(--color-accent-600)]" aria-hidden />
      <span>
        <strong className="font-semibold text-[var(--color-text)]">This works better in desktop mode.</strong> On a wide
        screen the problem, the editor and your test results sit side by side.
      </span>
    </p>
  );
}
