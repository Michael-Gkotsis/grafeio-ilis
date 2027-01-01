// Metres as the clerk writes them («8,60 μ») to whole cm and back.
//
// Purpose: the «Πλάτος» / «Βάθος» fields and the position words of a piece.
// Does NOT: check the limits of a room (core/plan/edit.ts `resizeRoom`).
// Owner layer: renderer/shared/ui (pure).
// Covering test: test/plan-geometry.test.ts.

/** 860 → «8,60 μ». */
export const metres = (cm: number): string => `${(cm / 100).toFixed(2).replace('.', ',')} μ`;

/** «8,6», «8.60 μ», «8» → cm; null when it is not a number of metres. */
export function parseMetres(text: string): number | null {
  const t = text
    .trim()
    .replace(/\s*[μm]\.?$/i, '')
    .replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Math.round(Number(t) * 100) : null;
}
