"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/shared/utils";

/**
 * The Particle wave stage: a black island with four layered sine waves that
 * fade into black — graphite, ember, smoke, spark. The mouse is the only motor:
 * moving it shifts the waves' phase and amplitude and lifts a soft orange glow
 * under the cursor; on leave the glow fades and the waves hold where they were
 * left. Nothing animates on load or on a timer, and reduced motion keeps the
 * picture still. The canvas is decorative; real text lives in `children`.
 *
 * Colours are read from the `--color-wave-*` tokens (N9), so the stage follows
 * the design system rather than carrying its own hexes.
 */
export function WaveStage({
  children,
  level = 0.5,
  className,
  contentClassName,
}: {
  children: React.ReactNode;
  /** 0–1: how high the front (spark) wave rides. */
  level?: number;
  className?: string;
  contentClassName?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let mx = 0.5;
    let my = 0.5;
    let glow = 0;
    let gx = -1;
    let gy = -1;
    let raf = 0;

    const token = (name: string) => getComputedStyle(stage).getPropertyValue(name).trim();

    function draw() {
      if (!stage || !canvas || !ctx) return;
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const W = r.width;
      const H = r.height;
      const ground = token("--color-wave-ground");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, W, H);

      const layers: [string, number, number, number, number][] = [
        [token("--color-wave-1"), 150, 18, 1.4, 0],
        [token("--color-wave-2"), 122, 15, 1.9, 1.3],
        [token("--color-wave-3"), 96, 13, 2.4, 2.1],
        [token("--color-wave-4"), 70 + Math.max(0, Math.min(1, level)) * 20, 10, 3.1, 3.4],
      ];
      for (const [col, off, amp, freq, ph] of layers) {
        const base = (H - off) / H;
        const A = amp * (0.6 + my * 0.9);
        const P = ph + mx * 2.4;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 6) {
          ctx.lineTo(
            x,
            H * base +
              Math.sin((x / W) * Math.PI * freq + P) * A +
              Math.sin((x / W) * Math.PI * freq * 2.3 + P * 0.7) * A * 0.35,
          );
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, H * base - amp, 0, H);
        g.addColorStop(0, col);
        g.addColorStop(1, ground);
        ctx.fillStyle = g;
        ctx.fill();
      }

      if (glow > 0.01 && gx >= 0) {
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 180);
        g.addColorStop(0, `rgb(217 119 87 / ${0.22 * glow})`);
        g.addColorStop(1, "rgb(217 119 87 / 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse" || reduced.matches || !stage) return;
      const r = stage.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width;
      my = (e.clientY - r.top) / r.height;
      gx = e.clientX - r.left;
      gy = e.clientY - r.top;
      glow = 1;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }

    function onLeave() {
      const fade = () => {
        glow *= 0.86;
        draw();
        if (glow > 0.01) raf = requestAnimationFrame(fade);
        else {
          glow = 0;
          draw();
        }
      };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fade);
    }

    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    const ro = new ResizeObserver(() => draw());
    ro.observe(stage);
    // The theme toggle re-points the tokens; redraw once when it does.
    const mo = new MutationObserver(() => draw());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    draw();

    return () => {
      cancelAnimationFrame(raf);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      ro.disconnect();
      mo.disconnect();
    };
  }, [level]);

  return (
    <div ref={stageRef} className={cn("stage", className)}>
      <canvas ref={canvasRef} aria-hidden />
      <div className={cn("stage-in", contentClassName)}>{children}</div>
    </div>
  );
}
