// Which statuses the «Σβήσε καταστάσεις και άδειες» of the soldiers' calendar may cut.
//
// Purpose: `clearableIn`: the statuses of one soldier that touch a span and are not exits or ΔΝ (penalties and move reasons count).
// Does NOT: change anything (handlers/clearStatuses.ts does).
// Owner layer: core/statuses (pure: no fs, no Electron, no React). Why: the menu (grey or not) and the command read ONE rule.
// Covering test: test/clear-statuses.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';

/** The statuses of `pid` that the span touches and this command may cut (no exits and ΔΝ: those are the old «Σβήσε»). */
export const clearableIn = (s: Pick<AppState, 'statuses'>, pid: number, from: ISODate, to: ISODate): Status[] =>
  s.statuses.filter(
    (x) => x.pid === pid && !x.auto && TYPES[x.type].cat !== 'out' && x.from <= to && (!!x.open || x.to >= from),
  );
