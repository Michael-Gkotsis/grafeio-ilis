// Handler: the ΗΚΑΙ row of a built-in cadre rank (PR 2.35, Michael 12/12: «Γραμμή ΗΚΑΙ» in Ρυθμίσεις › Λίστες).
//
// Purpose: `handleSetCadreRankRow` stores the row chosen for a rank in `settings.lists.cadreRow` (an empty row = back to
//   the default) and moves the members of that rank who followed the old rule to the new row, in ONE command (one undo).
// Does NOT: touch a member whose row was set by hand to something else, the rows themselves or the soldiers.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/people and core/model.
// Why: `Cadre.hk` is stored on the member, so a new choice must reach the members, else the paper would not change.
//   Nothing stored = the row of today (`guessHk`), so no paper changes until the user picks a row.
// Covering test: test/pr235-rank-row.test.ts.
import { guessHk, hkCadreRows } from '../../people/hkRows';
import { itemKey } from '../../people/ranks';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/** Handler of the command `setCadreRankRow`: rank `rank` counts in ΗΚΑΙ row `row` ('' = the default row). */
export function handleSetCadreRankRow(s: AppState, c: CommandOf<'setCadreRankRow'>): Result {
  const before = s.settings.lists;
  const k = itemKey(c.rank);
  if (!k) throw new Error('Δεν βρέθηκε ο βαθμός');
  if (c.row && !hkCadreRows(before).includes(c.row)) throw new Error('Δεν βρέθηκε η γραμμή');
  const map = { ...(before?.cadreRow || {}) };
  delete map[k];
  // the row the rank goes to without a choice is not stored: «nothing stored» stays the same as «the default»
  const { cadreRow: _was, ...bare } = before || {};
  if (c.row && c.row !== guessHk(c.rank, { ...bare, ...(Object.keys(map).length ? { cadreRow: map } : {}) }))
    map[k] = c.row;
  const { cadreRow: _old, ...others } = before || {};
  const lists = Object.keys(map).length ? { ...others, cadreRow: map } : others;
  // only the members who followed the rule move: a row set by hand on the card stays
  const cadreList = s.cadreList.map((x) =>
    itemKey(x.rank) === k && x.hk === guessHk(x.rank, before, x.origin)
      ? { ...x, hk: guessHk(x.rank, lists, x.origin) }
      : x,
  );
  return {
    state: { ...s, cadreList, settings: { ...s.settings, lists } },
    text: 'Ρυθμίσεις: λίστα Βαθμοί στελεχών: ' + c.rank + ': γραμμή ΗΚΑΙ: ' + (c.row || 'όπως πριν'),
    files: [],
  };
}
