// Handler: «Γύρισαν (N)» of the list «Ποιοι γυρίζουν και πότε» (PR 3.1, P-132).
//
// Purpose: `handleEndLeaves` (the command `endLeaves`): ends many leaves, hospital stays or open absences on the same day
//   and hour in ONE command = ONE undo. Each one is the command `endLeave`.
// Does NOT: ask the user (the dialog does) or decide anything of its own: the state and the files are the ones of the
//   single `endLeave` commands put together.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: six soldiers who came back together took the same steps six times, with six undos.
// A leave that cannot end now (it already ended, its man is gone) is left out and named in the text («Δεν έγιναν: …»);
// when none can end the command fails and nothing changes.
// Covering test: test/pr31-returns-core.test.ts.
import { shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';
import { run } from '../run';

/** At most this many names in a sentence; the rest is «και N ακόμα». */
const SHOWN = 5;

/** Names of men for a sentence: up to 5, then «και N ακόμα». */
export const namesLine = (names: string[]): string =>
  names.slice(0, SHOWN).join(', ') + (names.length > SHOWN ? ' και ' + (names.length - SHOWN) + ' ακόμα' : '');

/**
 * Handler of the command `endLeaves`: every id ends on `date` at `time` («» = no hour).
 * @see test/pr31-returns-core.test.ts
 */
export function handleEndLeaves(s: AppState, c: CommandOf<'endLeaves'>, ctx: Ctx): Result {
  if (!c.ids.length) throw new Error('Διάλεξε ποιοι γύρισαν');
  const nameOf = (state: AppState, id: string) => {
    const st = state.statuses.find((x) => x.id === id);
    const p = st ? state.people.find((x) => x.id === st.pid) : undefined;
    return p ? shortName(p) : id;
  };
  const files = new Set<string>();
  const done: string[] = [];
  const left: string[] = [];
  let state = s;
  let firstError = '';
  for (const id of new Set(c.ids)) {
    const who = nameOf(state, id);
    try {
      const r = run(state, { t: 'endLeave', id, date: c.date, time: c.time }, ctx);
      state = r.state;
      for (const f of r.files) files.add(f);
      done.push(who);
    } catch (e) {
      left.push(who);
      firstError ||= e instanceof Error ? e.message : String(e);
    }
  }
  if (!done.length) throw new Error(firstError || 'Δεν τελείωσε καμία άδεια');
  return {
    state,
    text:
      (done.length === 1 ? 'Γύρισε 1: ' : 'Γύρισαν ' + done.length + ': ') +
      namesLine(done) +
      (left.length ? '. Δεν έγιναν: ' + namesLine(left) : ''),
    files: [...files],
  };
}
