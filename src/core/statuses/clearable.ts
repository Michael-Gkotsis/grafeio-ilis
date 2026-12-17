// Which statuses the «Σβήσε καταστάσεις και άδειες» of the soldiers' calendar may cut.
//
// Purpose: `clearableIn`: the statuses of one soldier that touch a span and are not exits, penalties or move reasons.
// Does NOT: change anything (handlers/clearStatuses.ts does).
// Owner layer: core/statuses (pure: no fs, no Electron, no React). Why: the menu (grey or not) and the command read ONE rule.
// Covering test: test/clear-statuses.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';
import { moveStatus } from '../people/kinds';

/** The statuses of `pid` that the span touches and this command may cut (no exits, penalties or move reasons). */
export const clearableIn = (s: Pick<AppState, 'statuses'>, pid: number, from: ISODate, to: ISODate): Status[] =>
  s.statuses.filter(
    (x) =>
      x.pid === pid &&
      !x.auto &&
      TYPES[x.type].cat !== 'out' &&
      TYPES[x.type].cat !== 'pun' &&
      !moveStatus(x) &&
      x.from <= to &&
      (!!x.open || x.to >= from),
  );
