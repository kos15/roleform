import { describe, it } from "vitest";
/**
 * Shipped images stay small.
 *
 * Every raster under public/ is WebP, except the app icons: iOS reads
 * apple-touch-icon only as PNG, and the manifest, favicon and push-badge icons
 * are PNG for the same reach (app/manifest.ts, app/layout.tsx). The mascot
 * sheets are drawn at 60–80 CSS px a frame by the guide
 * (components/roleform-guide.tsx) and at 96 px (78 px in narrow containers) by
 * the wait overlay (components/rf-wait/rf-wait.js). A 3×3 sheet of 720 px gives
 * 240 px frames: sharp at 3× for the guide and at 2.5× for the overlay.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./files";

const RASTER = /\.(png|jpe?g|gif|bmp|tiff?|webp|avif)$/i;
/** PNG by necessity: platform icons. */
const ICON = /^public\/(icons\/|apple-touch-icon(-precomposed)?\.png$|favicon\.ico$)/;
const VIDEO = /\.(mp4|mov|webm|avi|mkv|gif)$/i;

function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });
}

/** Width and height from a WebP header: VP8X (extended), VP8L (lossless) or VP8 (lossy). */
function webpSize(file: string): { w: number; h: number } {
  const b = readFileSync(join(ROOT, file));
  assert.equal(b.toString("ascii", 0, 4), "RIFF", `${file} is not RIFF`);
  assert.equal(b.toString("ascii", 8, 12), "WEBP", `${file} is not WebP`);
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
}

describe("public images", () => {
  const files = walk("public");

  it("ships every non-icon raster as WebP", () => {
    const offenders = files.filter((f) => RASTER.test(f) && !ICON.test(f) && !/\.webp$/i.test(f));
    assert.deepEqual(offenders, []);
  });

  it("ships no video or GIF animation (motion is CSS and canvas)", () => {
    assert.deepEqual(files.filter((f) => VIDEO.test(f)), []);
  });

  it("sizes the mascot sheets to what they are drawn at", () => {
    for (const f of files.filter((f) => f.startsWith("public/mascots/"))) {
      const { w, h } = webpSize(f);
      assert.ok(w <= 720 && h <= 720, `${f} is ${w}×${h}, over 720`);
      assert.ok(statSync(join(ROOT, f)).size <= 100_000, `${f} is over 100 KB`);
    }
  });
});
