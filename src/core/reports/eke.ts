// The «ΕΚΕ» filter of a form (Έντυπα): only soldiers in training for a specialty, or only those without (Michael 24/11).
// Purpose: `ekeOn` (is the filter in force), `byEke` (the filter) and `ekeWords` (its words in the summary of a form).
// Does NOT: set the ΕΚΕ of a soldier (core/commands) or draw the buttons (renderer/pages/reports/ui/EidChips.tsx).
// Owner layer: core/reports (pure). Why: the filter counts only in unit mode (otherwise it is not shown and must not cut anybody).
// Covering test: test/eke.test.ts.
import type { ISODate } from '../lib/dates';
import { isUnit } from '../model/mode';
import type { Person } from '../model/person';
import type { RepPick } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { ekeState } from '../people/unitMode';

/** True when the pick asks for the ΕΚΕ filter and the app is in unit mode. */
export const ekeOn = (s: Pick<AppState, 'settings'>, pk: RepPick): boolean => !!pk.eke && isUnit(s.settings);

/** Keeps the soldiers in ΕΚΕ on day `d` («in») or those not in ΕΚΕ («out»); everybody when the filter is off. */
export function byEke(list: Person[], pk: RepPick, s: Pick<AppState, 'settings'>, d: ISODate): Person[] {
  if (!ekeOn(s, pk)) return list;
  const want = pk.eke === 'in';
  return list.filter((p) => (ekeState(p, d) === 'now') === want);
}

/** The words of the ΕΚΕ filter for the summary of a form (empty when it is off). */
export const ekeWords = (s: Pick<AppState, 'settings'>, pk: RepPick): string[] =>
  ekeOn(s, pk) ? [pk.eke === 'in' ? 'μόνο σε ΕΚΕ' : 'χωρίς ΕΚΕ'] : [];
