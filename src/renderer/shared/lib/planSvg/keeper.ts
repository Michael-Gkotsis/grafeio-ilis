// The drawings of floor plans as PNG, kept until the drawing changes.
//
// Purpose: `pngKeeper` = a function that makes the PNG of one drawing and gives the old one for the same SVG.
// Does NOT: draw the SVG or place the picture.
// Owner layer: renderer/shared/lib. Why: the caller makes one at a time, so a PC with 2 GB of RAM holds one canvas.
// Covering test: test/room-print-window.test.ts, test/armory-print-window.test.ts.
import { svgPng } from '../svgPng';

/** 300 pixels for each inch of paper (1 unit of the drawing = 1 pt). */
const SCALE = 300 / 72;

/** `(id, svg, box)` = the base64 PNG, or null when it cannot be made. */
export function pngKeeper() {
  const kept = new Map<string, { svg: string; png: string }>();
  return async (id: string, svg: string, box: { w: number; h: number }): Promise<string | null> => {
    const old = kept.get(id);
    if (old && old.svg === svg) return old.png;
    const png = await svgPng(svg, box.w, box.h, SCALE);
    if (!png) return null;
    kept.set(id, { svg, png });
    return png;
  };
}
