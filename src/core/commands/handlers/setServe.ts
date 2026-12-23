// Handler: the months of service of many soldiers, one undo.
//
// Purpose: `handleSetServe` (the command `setServe`): each man of `pids` gets `serve` months.
// Does NOT: choose the men or the months (the window does) or touch a day typed by hand (`dischargeFix`).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the app gave 8 months to every new man of a border unit; ν. 5265/2026 (άρθρο 246) gives 9 to a man with full service,
//   and only the clerk knows who has the reduced one.
// Covering test: test/fek-numbers.test.ts.
import { readServe } from '../../model/serve';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';

/** Handler of the command `setServe`; 12 months are stored as no field, as everywhere. */
export function handleSetServe(s: AppState, c: CommandOf<'setServe'>, _ctx: Ctx): Result {
  const ids = new Set(c.pids);
  const serve = readServe(c.serve);
  let n = 0;
  const people = s.people.map((p) => {
    if (!ids.has(p.id) || readServe(p.serve) === serve) return p;
    n++;
    const { serve: _old, ...rest } = p;
    return serve === 12 ? rest : { ...rest, serve };
  });
  if (!n) throw new Error('Διάλεξε στρατιώτες');
  return {
    state: { ...s, people },
    text: 'Θητεία ' + serve + ' μήνες σε ' + n + (n === 1 ? ' στρατιώτη' : ' στρατιώτες'),
    files: [],
  };
}
