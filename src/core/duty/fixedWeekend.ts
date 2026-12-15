// «Και ΣΚ / αργίες» of a permanent post (PR 2.19, Michael Q9, P-234).
//
// Purpose: `fixedOnDay` (does the permanent person of post `k` come on `date`?) and `fixedExitWarn` (the warning when a
//   permanent person gets an exit on a day his post applies).
// Does NOT: block the exit (it is only a warning), place anybody (the fill does) or change a form.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the app wrote the permanent men on every Saturday, Sunday and holiday and let the same men go out with no word.
//   `settings.fixedNoWk[k]` (optional; missing = on = as before) turns the weekend and holidays off for one post.
// Covering test: test/pr219-fixed-weekend.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { isHol } from './holidays';
import { postsOn } from './posts';

/** Does the permanent person of post `k` come on `date`? A weekday: yes. A weekend or holiday: unless the post has the switch off. */
export const fixedOnDay = (s: Pick<AppState, 'settings'>, date: ISODate, k: string): boolean =>
  !s.settings.fixedNoWk?.[k] || !isHol(s.settings, date);

/**
 * «Μόνιμος Λ/Υ: έχει θέση αυτή τη μέρα» for a man who is the permanent person of a post that exists and applies on
 * `date`; null for everyone else.
 */
export function fixedExitWarn(s: AppState, date: ISODate, pid: number): string | null {
  const fixed = s.settings.fixed;
  if (!fixed) return null;
  const x = postsOn(s.settings, date).find((p) => fixed[p.k] === pid && fixedOnDay(s, date, p.k));
  return x ? 'Μόνιμος ' + x.label + ': έχει θέση αυτή τη μέρα' : null;
}
