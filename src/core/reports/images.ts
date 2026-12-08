// The user's own pictures on the paper of a form («Θέσεις στο χαρτί…» › + Εικόνα…).
//
// Purpose: `REP_IMAGES_MAX` and `cleanImages` (what comes from the database or the screen, checked).
// Does NOT: place or write a picture (main/reports.ts, main/xlDrawings.ts do).
// Owner layer: core/reports (pure: no fs, no Electron, no React); imports core/model.
// Why: the saved list can come from an older or edited database; only well-formed pictures are kept.
// Covering test: test/report-head-images.test.ts.
import type { RepImage } from '../model/reportTypes';

export type { RepImage } from '../model/reportTypes';

/** Most pictures on one form. */
export const REP_IMAGES_MAX = 8;

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => !!x && typeof x === 'object';
// a whole number in [lo, hi], else d
const whole = (q: unknown, lo: number, hi: number, d: number) =>
  typeof q === 'number' && Number.isFinite(q) ? Math.min(hi, Math.max(lo, Math.round(q))) : d;

/**
 * The pictures, checked: id = sha1 (40 hex), row 1–500, column 1–60, height 0.3–12 cm (default 2).
 * @returns undefined when none is left
 */
export function cleanImages(v: unknown): RepImage[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.slice(0, REP_IMAGES_MAX).flatMap((x: unknown): RepImage[] => {
    if (!isObj(x) || typeof x.id !== 'string' || !/^[0-9a-f]{40}$/.test(x.id)) return [];
    const a: Raw = isObj(x.at) ? x.at : {};
    const h =
      typeof x.h === 'number' && Number.isFinite(x.h) ? Math.min(12, Math.max(0.3, Math.round(x.h * 10) / 10)) : 2;
    return [
      {
        id: x.id,
        at: { rel: a.rel === 'foot' ? 'foot' : 'top', r: whole(a.r, 1, 500, 1), c: whole(a.c, 1, 60, 1) },
        h,
        ...(x.pages === 'all' ? { pages: 'all' as const } : {}),
        ...(x.gray ? { gray: true } : {}),
      },
    ];
  });
  return out.length ? out : undefined;
}
