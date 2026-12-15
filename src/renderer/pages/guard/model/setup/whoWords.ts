// «Ποιος μπαίνει πού» in words: one sentence per Σ.Ι. or status, and the bulk choices of its services.
// Purpose: `whoSentence` (the sentence of a row), `bulkTargets` (what the quick buttons set), `siSetMany` and `statSetMany`
//   (one saved change for many cells: one undo step, not one per cell).
// Does NOT: render anything or save (ui/sections/WhoWords.tsx and the hooks `useSi` / `useStat` do).
// Owner layer: renderer/pages/settings. Why: UX v2 plan sections 9 and 11 (rule R12): the person reads «17 από 24» instead
//   of 24 boxes; the grid stays behind «Πίνακας». The rules are the old ones: the changes are the same `toggleCell` and
//   `cellChange` the grid calls, chained.
// Covering test: test/ux-who-words.test.ts.
import type { UserLists } from '../../../../../shared/ranks';
import { siCellOf } from '../../../../../shared/si';
import { statCellOf, type StatCell } from '../../../../../shared/stat';
import type { TypeKey } from '../../../../../shared/domain';
import type { DutyCol } from './dutyCols';
import { toggleCell, type SiChange } from './siView';
import { cellChange, rowName, type StatChange } from './statView';

/** The value of one duty for a row of Σ.Ι. or status (a Σ.Ι. knows only `yes` and `no`). */
export interface WhoCell {
  id: string;
  name: string;
  armed: boolean;
  v: StatCell;
}

/** The quick buttons: every duty «Ναι», every armed duty «Όχι», every duty «Όχι» (P-031). «Όπως τα έφερε η εφαρμογή» is the old reset. */
export type WhoBulk = 'yes' | 'armedNo' | 'allNo';

const NAMES_SHOWN = 4;

/** The words and the quick buttons speak only about the duties of the form in force; the grid keeps the others (P-026). */
const ownForm = (c: DutyCol) => !c.inPhase;

/** `Α, Β, Γ και άλλες 2`, at most four names. */
function nameList(cells: WhoCell[]): string {
  const names = cells.slice(0, NAMES_SHOWN).map((c) => c.name);
  const more = cells.length - names.length;
  return names.join(', ') + (more > 0 ? ' και άλλες ' + more : '');
}

/**
 * The sentence of a row: where the person goes in and where not.
 * @param cells - one entry per duty column, in the order of the columns
 * @returns `all` when every duty is «Ναι»; `text` is always one or two sentences (no «Τώρα:»)
 */
export function whoSentence(cells: WhoCell[]): { all: boolean; text: string } {
  const yes = cells.filter((c) => c.v === 'yes');
  const last = cells.filter((c) => c.v === 'last');
  const no = cells.filter((c) => c.v === 'no');
  if (!cells.length) return { all: true, text: 'Δεν υπάρχει υπηρεσία ακόμα.' };
  if (yes.length === cells.length) return { all: true, text: 'Μπαίνει σε όλες τις υπηρεσίες (' + cells.length + ').' };
  if (yes.length === 1 && !last.length && no.length === cells.length - 1)
    return { all: false, text: 'Μπαίνει μόνο στη ' + yes[0].name + '.' };
  const parts = ['Μπαίνει σε ' + yes.length + ' από ' + cells.length + ' υπηρεσίες.'];
  if (last.length) parts.push('Αν δεν υπάρχει άλλος: ' + nameList(last) + '.');
  if (no.length) parts.push('Δεν μπαίνει: ' + nameList(no) + '.');
  return { all: false, text: parts.join(' ') };
}

/** The value each quick button gives to each duty; a duty it leaves as it is is not in the map. */
export function bulkTargets(cells: WhoCell[], mode: WhoBulk): Map<string, StatCell> {
  if (mode === 'yes') return new Map(cells.map((c) => [c.id, 'yes' as StatCell]));
  if (mode === 'allNo') return new Map(cells.map((c) => [c.id, 'no' as StatCell]));
  return new Map(cells.filter((c) => c.armed).map((c) => [c.id, 'no' as StatCell]));
}

/** The cells of a Σ.I. row, from the lists (the same `siCellOf` the grid reads). */
export function siCells(lists: UserLists, label: string, cat: string, cols: DutyCol[]): WhoCell[] {
  return cols.filter(ownForm).map((b) => ({
    id: b.id,
    name: b.name,
    armed: b.armed,
    v: siCellOf(lists, label, cat, b).ok ? 'yes' : 'no',
  }));
}

/** The cells of a status row, from the lists (the same `statCellOf` the grid reads). */
export function statCells(lists: UserLists, type: TypeKey, own: string, cols: DutyCol[]): WhoCell[] {
  return cols.filter(ownForm).map((b) => ({
    id: b.id,
    name: b.name,
    armed: b.armed,
    v: statCellOf(lists, type, own || undefined, b).v,
  }));
}

/**
 * Σ.Ι.: many cells in one change. A cell that already has the value is skipped.
 * @returns `null` when nothing changes
 */
export function siSetMany(
  lists: UserLists,
  label: string,
  cat: string,
  cols: DutyCol[],
  target: Map<string, StatCell>,
): SiChange | null {
  let cfg = lists.si || {};
  let n = 0;
  for (const b of cols) {
    const want = target.get(b.id);
    if (!want) continue;
    const now = { ...lists, si: cfg };
    if (siCellOf(now, label, cat, b).ok === (want === 'yes')) continue;
    cfg = toggleCell(now, cfg, label, cat, b).si;
    n++;
  }
  if (!n) return null;
  const who = cat ? label + ' ' + cat : label;
  return { si: cfg, text: who + ': αλλαγή σε ' + n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') };
}

/**
 * Status: many cells in one change (`next` = the whole lists, as `cellChange` can give).
 * @returns `null` when nothing changes
 */
export function statSetMany(
  lists: UserLists,
  type: TypeKey,
  own: string,
  cols: DutyCol[],
  target: Map<string, StatCell>,
  now: (l: UserLists, b: DutyCol) => StatCell,
): StatChange | null {
  let cur = lists;
  let n = 0;
  for (const b of cols) {
    const want = target.get(b.id);
    if (!want || now(cur, b) === want) continue;
    const c = cellChange(cur, type, own, b, want);
    cur = c.next ?? { ...cur, stat: c.stat };
    n++;
  }
  if (!n) return null;
  return { next: cur, text: rowName(type, own) + ': αλλαγή σε ' + n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') };
}
