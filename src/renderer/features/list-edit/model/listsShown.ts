// What the list editor may speak about when functions are closed.
// Purpose: `listShows` (the open functions), `listOpen` (which lists are offered), `plainPick` («Μετρά ως» without the
//   ΗΚΑΙ columns, rule 16) and `effectSaid` (an effect line without the words of a closed function).
// Does NOT: change a stored value by itself: a plain choice keeps the stored column while the person picks its own mode.
// Owner layer: renderer/features/list-edit. Why: a closed function is not named or asked about (@decision Michael 23/12).
// Covering test: test/closed-inside.test.ts.
import { LEAVE_NO_COL, MOVE_OUT, hkColsOf, type ListId, type UserLists } from '../../../../shared/ranks';
import { HK_K } from '../../../../shared/rules';
import type { Settings } from '../../../../core/model/settings';
import { cadrePageOf } from '../../../../core/cadre/cadrePage';
import { dutyShows, type DutyShows } from '../../../shared/lib/dutyShows';
import { sideShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';

/** The choice each own item carries: [field, title, options [value, name]]. */
export type ListPick = { f: 'hk' | 'col'; label: string; opts: [string, string][]; plain?: boolean };

/** The open functions, plus whether the soldiers are open. */
export type ListShows = DutyShows & { people: boolean };

/** Everything open. */
export const ALL_OPEN: ListShows = {
  guard: true,
  hkai: true,
  outs: true,
  weapons: true,
  cadre: true,
  med: true,
  pun: true,
  leave: true,
  kin: true,
  people: true,
};

/** The open functions of these settings. */
export const listShows = (st: Pick<Settings, 'hide'>): ListShows => ({
  ...dutyShows(st),
  people: sideShown(st, 'p'),
});

/** Is the list offered? The lists of a closed function are not. */
export function listOpen(id: ListId, s: ListShows): boolean {
  if (id === 'weaponTypes' || id === 'weaponOut') return s.weapons;
  if (id === 'siUnarmed') return s.guard;
  if (id === 'cadreRanks' || id === 'cadreAbs' || id === 'cadreRoles') return s.cadre;
  if (['soldierRanks', 'essos', 'posts', 'roles', 'subUnits'].includes(id)) return s.people;
  return true;
}

/** A status of the cadre shows while the status page of its column is open; the other lists show every row. */
export const rowOpen = (id: ListId, col: string, s: ListShows): boolean => id !== 'cadreAbs' || s[cadrePageOf(col)];

/** The choice of a list without the columns of closed status pages. */
export function openPick(id: ListId, full: ListPick | undefined, s: ListShows): ListPick | undefined {
  if (!full || id !== 'cadreAbs') return full;
  return { ...full, opts: full.opts.filter(([v]) => !v || rowOpen(id, v, s)) };
}

type Mode = 'away' | 'kol' | 'present' | 'out';
const MODE_NAME: Record<Mode, string> = {
  away: 'Απών',
  kol: 'Κωλυόμενος',
  present: 'Παρών',
  out: 'Εκτός δύναμης',
};

const isKol = (col: string, lists: UserLists): boolean =>
  HK_K.some(([k]) => k === col) || hkColsOf(lists).some((c) => c.grp === 'kol' && c.key === col);

// How a stored column counts. An empty cadre column = «only in the list», so the man is present.
function modeOf(id: ListId, col: string, lists: UserLists): Mode {
  if (col === MOVE_OUT) return 'out';
  if (col === LEAVE_NO_COL || (id === 'cadreAbs' && !col)) return 'present';
  return isKol(col, lists) ? 'kol' : 'away';
}

/**
 * The plain «Μετρά ως» choice of an item when the ΗΚΑΙ is closed: each option stands for a stored column; the option of
 * the item's own mode keeps the stored column. «Κωλυόμενος» is offered only to an item that already counts so.
 * @param full - the choice with the ΗΚΑΙ columns (its first option is the default of a new item)
 * @param col - the stored (or default) column of the item
 */
export function plainPick(id: ListId, full: ListPick, col: string, lists: UserLists): ListPick {
  const mine = modeOf(id, col, lists);
  const modes: Mode[] = ['away', ...(mine === 'kol' ? (['kol'] as const) : []), 'present'];
  if (id === 'moveWhys') modes.push('out');
  const value = (m: Mode): string => {
    if (m === mine) return col;
    return full.opts.find(([v]) => modeOf(id, v, lists) === m)?.[0] ?? col;
  };
  return { f: full.f, label: 'Μετρά ως', opts: modes.map((m) => [value(m), MODE_NAME[m]]), plain: true };
}

/** An effect line of a leave kind or a move reason, without the words of «Υπηρεσίες» or «Εξοδούχοι» when closed. */
export function effectSaid(text: string, s: ListShows): string {
  const none = joinWords([s.guard && 'υπηρεσία', s.outs && 'έξοδο'], 'και');
  const nones = joinWords([s.guard && 'υπηρεσίες', s.outs && 'έξοδο'], 'και');
  return text
    .replace(', χωρίς υπηρεσία και έξοδο', none ? ', χωρίς ' + none : '')
    .replace(' · χωρίς υπηρεσίες και έξοδο', nones ? ' · χωρίς ' + nones : '')
    .replace(/ · (όχι υπηρεσίες|μπαίνει σε υπηρεσίες)/, (m) => (s.guard ? m : ''))
    .replace(/ · (όχι|βγαίνει) έξοδο/, (m) => (s.outs ? m : ''));
}

/**
 * The choice a row or the add form draws: all of it with the ΗΚΑΙ open; without it no ΗΚΑΙ row of a rank, and the plain
 * «Μετρά ως» in place of the ΗΚΑΙ column.
 */
export function shownPick(
  id: ListId,
  full: ListPick | undefined,
  col: string,
  lists: UserLists,
  s: ListShows,
): ListPick | undefined {
  if (!full || s.hkai) return full;
  return full.f === 'hk' ? undefined : plainPick(id, full, col, lists);
}
