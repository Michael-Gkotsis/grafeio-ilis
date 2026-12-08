// Handler: «Νέα έκδοση από…» of a duty (Michael, 1/12; main #433).
//
// Purpose: `handleBlockVersion`, the command `blockVersion`: a copy of the duty with its own settings from the day
//   `from`; the old one ends the day before.
// Does NOT: change the settings of the copy (the user does it with «Επεξεργασία», `editBlock`) or past duties.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model and the other core folders.
// Why: A duty that changes from a day on (more numbers, other hours) keeps its old form for the past days. The copy
//   points to the first duty (`BlockDef.of`): they count together in fairness and share one column in the check; the
//   duties already entered from `from` on move to the keys of the copy (same seat, same person), and so does the
//   permanent person of a seat.
// Covering test: test/service-dates.test.ts.
import { addDays, dmy } from '../../lib/dates';
import type { BlockDef } from '../../model/duty';
import { blockOn, blocksOf, phaseName, withBlocks } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import type { UserLists } from '../../model/lists';
import type { CommandOf, Ctx, Result } from '../types';
import { usedKeys } from '../blocks';

/** The duties from `from` on, moved from the keys of `b` to `keys` (same order). Only in the form in force. */
function moveGuards(s: AppState, b: BlockDef, keys: string[], from: string, active: boolean): AppState['guards'] {
  if (!active) return s.guards;
  const guards = { ...s.guards };
  for (const d in guards)
    if (d >= from) {
      const g = { ...guards[d] };
      const moved = b.posts.filter((p, q) => {
        if (g[p.k] == null) return false;
        g[keys[q]] = g[p.k];
        delete g[p.k];
        return true;
      });
      if (moved.length) guards[d] = g;
    }
  return guards;
}

/**
 * «Ποιος μπαίνει πού»: the answers of the Σ.Ι. table and of the Καταστάσεις table are kept under the id of the duty,
 * so the copy gets its own entry with the same value in every row (label rows, category rows, user's own kinds).
 * @returns the lists and how many answers were copied; `n` 0 = nothing to copy (the same lists object)
 */
export function copyWhoAnswers(
  lists: UserLists | undefined,
  oldId: string,
  newId: string,
): { lists: UserLists | undefined; n: number } {
  if (!lists) return { lists, n: 0 };
  let n = 0;
  const copy = <T>(cells: Record<string, Record<string, T>> | undefined) => {
    if (!cells) return cells;
    return Object.fromEntries(
      Object.entries(cells).map(([row, byDuty]) => {
        if (byDuty[oldId] == null || byDuty[newId] != null) return [row, byDuty];
        n++;
        return [row, { ...byDuty, [newId]: byDuty[oldId] }];
      }),
    );
  };
  const si = lists.si?.cells ? { ...lists.si, cells: copy(lists.si.cells) } : lists.si;
  const stat = lists.stat?.cells ? { ...lists.stat, cells: copy(lists.stat.cells) } : lists.stat;
  if (!n) return { lists, n };
  return { lists: { ...lists, ...(si ? { si } : {}), ...(stat ? { stat } : {}) }, n };
}

/**
 * Handler of the command `blockVersion`.
 * @throws for the Λ/Υ-Δ/Υ, a deleted duty, a day that is not tomorrow or later, or out of the duty's days
 */
export function handleBlockVersion(s: AppState, c: CommandOf<'blockVersion'>, ctx: Ctx): Result {
  const list = blocksOf(s.settings, c.phase);
  const i = list.findIndex((x) => x.id === c.id);
  const b = list[i];
  if (!b || b.gone) throw new Error('Δεν βρέθηκε η υπηρεσία');
  if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ δεν έχουν εκδόσεις');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.from)) throw new Error('Η μέρα δεν είναι σωστή');
  if (c.from <= ctx.today)
    throw new Error('Η νέα έκδοση ξεκινά από αύριο και μετά (οι περασμένες υπηρεσίες δεν αλλάζουν)');
  if (!blockOn(b, c.from) || (b.from && b.from >= c.from))
    throw new Error('Η μέρα πρέπει να είναι μέσα στις μέρες της υπηρεσίας, μετά την πρώτη τους');
  const id =
    'x' +
    ctx
      .newId()
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 8);
  const used = usedKeys(s.settings);
  const keys = b.posts.map((_p, q) => {
    let k = id + '_' + (q + 1);
    while (used.has(k)) k += 'x';
    used.add(k);
    return k;
  });
  const { gone: _g, ...rest } = b;
  const copy: BlockDef = {
    ...rest,
    id,
    of: b.of || b.id,
    from: c.from,
    posts: b.posts.map((p, q) => ({ ...p, k: keys[q] })),
  };
  const old: BlockDef = { ...b, to: addDays(c.from, -1) };
  const nl = [...list];
  nl[i] = old;
  nl.splice(i + 1, 0, copy);
  const guards = moveGuards(s, b, keys, c.from, c.phase === (s.settings.phase || 'sven'));
  let settings = withBlocks(s.settings, c.phase, nl);
  // the permanent person of a seat goes to the same seat of the copy
  const fx = s.settings.fixed;
  if (fx && b.posts.some((p) => fx[p.k]))
    settings = {
      ...settings,
      fixed: { ...fx, ...Object.fromEntries(b.posts.flatMap((p, q) => (fx[p.k] ? [[keys[q], fx[p.k]]] : []))) },
    };
  // the answers of «Ποιος μπαίνει πού» follow the copy (P-195): a rule like «Σ.Ι. Ι3 δεν κάνει ΠΥΛΗ» stays
  const who = copyWhoAnswers(settings.lists, b.id, id);
  if (who.n) settings = { ...settings, lists: who.lists };
  return {
    state: { ...s, guards, settings },
    text:
      'ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ', ' +
      b.name +
      ': νέα έκδοση από ' +
      dmy(c.from) +
      ' (η παλιά τελειώνει ' +
      dmy(old.to!) +
      ')' +
      (who.n ? ' · μαζί και οι απαντήσεις «Ποιος μπαίνει πού»' : ''),
    files: [],
  };
}
