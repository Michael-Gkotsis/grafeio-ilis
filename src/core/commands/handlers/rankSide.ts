// Handler: «Μετρά ως» of a rank (PR 3 of the 2027 ranks, Ρυθμίσεις › Λίστες).
//
// Purpose: `handleSetRankSide` stores in `settings.lists.rankSide` that a rank counts as Αξιωματικός or Οπλίτης, or
//   forgets it when that is what the rank's ΗΚΑΙ row already says, in ONE command (one undo).
// Does NOT: change a member, a soldier or a ΗΚΑΙ row; the group is read at once by core/people/rankSide.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/people, core/duty and core/model.
// Why: @decision Michael 22/12; only a choice that differs from the default is stored, so «nothing stored» = as before.
// Covering test: test/ranks-side.test.ts.
import { hkRankOf } from '../../duty/indexes';
import type { UserLists } from '../../model/lists';
import type { AppState } from '../../model/state';
import { guessHk } from '../../people/hkRows';
import { isSoldierRow, readRankSide, sideOfHkRow } from '../../people/rankSide';
import { itemKey, listRows } from '../../people/ranks';
import type { CommandOf, Result } from '../types';

/** The groups the rank's rows give in the two rank lists; a soldier row or a civilian row offers no choice. */
function defaultSides(lists: UserLists | undefined, rank: string): ('off' | 'nco')[] {
  const k = itemKey(rank);
  const inList = (id: 'soldierRanks' | 'cadreRanks') => listRows(lists, id).some((r) => itemKey(r.name) === k);
  const rows = [
    ...(inList('soldierRanks') ? [hkRankOf(rank, lists)] : []),
    ...(inList('cadreRanks') ? [guessHk(rank, lists)] : []),
  ];
  return rows.flatMap((row) => {
    const side = sideOfHkRow(lists, row);
    return isSoldierRow(row) || !side || side === 'civ' ? [] : [side];
  });
}

/** Handler of the command `setRankSide`. */
export function handleSetRankSide(s: AppState, c: CommandOf<'setRankSide'>): Result {
  const before = s.settings.lists;
  const k = itemKey(c.rank);
  const sides = k ? defaultSides(before, c.rank) : [];
  if (!sides.length) throw new Error('Ο βαθμός αυτός δεν αλλάζει το «Μετρά ως».');
  if (c.side !== 'off' && c.side !== 'nco') throw new Error('Άγνωστη επιλογή');
  const map = readRankSide(before?.rankSide);
  delete map[k];
  if (sides.some((side) => side !== c.side)) map[k] = c.side;
  const { rankSide: _was, ...others } = before || {};
  const lists = Object.keys(map).length ? { ...others, rankSide: map } : others;
  return {
    state: { ...s, settings: { ...s.settings, lists } },
    text: 'Ο βαθμός ' + c.rank + ' μετρά ως ' + (c.side === 'off' ? 'Αξιωματικός' : 'Οπλίτης'),
    files: [],
  };
}
