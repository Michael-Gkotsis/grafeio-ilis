// What the duty pages may speak about.
//
// Purpose: `dutyShows` says which of the other functions are open, for Υπηρεσίες and the dialogs of a service.
// Does NOT: hide a screen or change a rule or a stored value (functions.ts and shown.ts decide what is open).
// Owner layer: renderer/shared/lib (pure). Why: a closed function is not named or asked about (@decision Michael 23/12).
// Covering test: test/closed-inside.test.ts.
import type { Settings } from '../../../shared/domain';
import { fnShown, sideShown } from './functions';

/** `cadre` = the cadre side; the rest are functions of their own. */
export function dutyShows(st: Pick<Settings, 'hide'>) {
  return {
    guard: fnShown(st, 'guard'),
    hkai: fnShown(st, 'hkai'),
    outs: fnShown(st, 'outs'),
    weapons: fnShown(st, 'weapons'),
    cadre: sideShown(st, 'c'),
    med: fnShown(st, 'records.med'),
    pun: fnShown(st, 'records.pun'),
    leave: fnShown(st, 'records.leave'),
    kin: fnShown(st, 'records.kin'),
  };
}

/** The rules as a text may say them: the parts of a closed function (weapon minutes, the ΗΚΑΙ time) are left out. */
export function shownRules<R extends object>(rules: R, st: Pick<Settings, 'hide'>): R {
  const { hkai, weapons } = dutyShows(st);
  return {
    ...rules,
    ...(weapons ? {} : { armAuto: undefined, armBefore: undefined, armAfter: undefined }),
    ...(hkai ? {} : { hkTime: undefined }),
  };
}

/** What {@link dutyShows} returns. */
export type DutyShows = ReturnType<typeof dutyShows>;
