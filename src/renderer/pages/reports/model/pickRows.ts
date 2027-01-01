// Έντυπα › form page, step «Ποιοι μπαίνουν» in rows: the step shows only the conditions in use, and the others are in
// «+ Πρόσθεσε όρο». The conditions of a group in use and free, the conditions with many values (rooms, Σ.Ι.,
// specialty, ΕΚΕ, religion), the search of the add list, the sentence at the top, the words of «Περισσότερες επιλογές»,
// and the count of each kind for «Ποιους αφορά».
// Purpose: `usedConds`, `freeConds`, `COND_LISTS`, `findConds`, `extrasOf`, `extraClear`, `pickSay`, `moreWords`,
//   `kindCounts`, `kindCountText`.
// Does NOT: decide who is in a form (core/reports `candidates`, `rowsOf`) or hold state (model/stepPick.ts).
// Owner layer: renderer/pages/reports. Why: pure, so the rows of the step are tested without a screen (Έντυπα
//   redesign, plan `designs/entypa-ux-2026-12-05/sxedio.md` sections 4.2 and 4.3).
// Covering test: test/reports-pick-rows.test.ts.
import { eidOptions } from '../../../../core/reports/eids';
import { eidsOf, withEids } from '../../../../core/reports/ownConds';
import { religionOptions } from '../../../../core/reports/religions';
import type { AppState } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import {
  REP_CONDS,
  defaultPick,
  roomList,
  rowNoun,
  rowsOf,
  sortsOf,
  type RepKind,
  type RepPick,
  type Report,
} from '../../../../shared/reports';
import { siCombos } from '../../../../shared/si';
import { dayWords } from './flow';

/** One condition of `REP_CONDS`. */
export type CondDef = (typeof REP_CONDS)[number];
type Group = { need: string[]; not: string[] };

const inUse = (g: Group, c: CondDef): boolean => g.need.includes(c.id) || g.not.includes(c.id);

/** The conditions the group `g` uses (not on «Όλοι»), in the order of the list. */
export const usedConds = (g: Group): CondDef[] => REP_CONDS.filter((c) => inUse(g, c));

/** The conditions the group `g` does not use: the choices of «+ Πρόσθεσε όρο». */
export const freeConds = (g: Group): CondDef[] => REP_CONDS.filter((c) => !inUse(g, c));

/** The add list in two parts: what is true on the day of the paper, and what the soldier has. */
export const COND_LISTS: { title: string; ids: CondDef['id'][] }[] = [
  { title: 'Τη μέρα του χαρτιού', ids: ['present', 'duty', 'post', 'med', 'pun', 'leave', 'other'] },
  { title: 'Ο στρατιώτης', ids: ['weapon', 'dnright', 'pdata'] },
];

const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** The conditions of `list` that match the search text (the name or one of the two answers); no text = all. */
export const findConds = (list: CondDef[], q: string): CondDef[] => {
  const t = plain(q.trim());
  return t ? list.filter((c) => plain(c.label + ' ' + c.yes + ' ' + c.no).includes(t)) : list;
};

/** A condition with many values. It applies to every group of conditions. */
export type ExtraId = 'rooms' | 'si' | 'eids' | 'eke' | 'religions';

/** One of them for a table: its name and whether it has a value now. */
export interface ExtraRow {
  id: ExtraId;
  label: string;
  has: boolean;
}

/**
 * The conditions with many values that exist for a table: rooms, Σ.Ι., ΕΚΕ (unit mode) and religion only for
 * soldiers; the specialty also for the cadre. One with no choice to offer (nobody has a specialty) is left out.
 */
export function extrasOf(state: AppState, pk: RepPick, soldiers: boolean): ExtraRow[] {
  const lists = state.settings.lists;
  const all: (ExtraRow & { on: boolean })[] = [
    { id: 'rooms', label: 'Θάλαμος', has: !!pk.rooms?.length, on: soldiers && roomList(state).length > 0 },
    { id: 'si', label: 'Σ.Ι.', has: !!pk.si?.length, on: soldiers && siCombos(lists?.si).length > 0 },
    {
      id: 'eids',
      label: 'Ειδικότητα',
      has: !!eidsOf(pk)?.length,
      on: eidOptions(soldiers ? state.people : state.cadreList, lists, eidsOf(pk)).length > 0,
    },
    { id: 'eke', label: 'ΕΚΕ', has: !!pk.eke, on: soldiers && isUnit(state.settings) },
    {
      id: 'religions',
      label: 'Θρήσκευμα',
      has: !!pk.religions?.length,
      on: soldiers && religionOptions(state.people, lists, pk.religions).length > 0,
    },
  ];
  return all.filter((x) => x.on || x.has).map(({ id, label, has }) => ({ id, label, has }));
}

/** «Βγάλε» of a condition with many values: its field with no value. */
export const extraClear = (id: ExtraId, pk: Pick<RepPick, 'eids' | 'own'> = {}): Partial<RepPick> =>
  id === 'eids' ? withEids(pk, undefined) : { [id]: undefined };

/** What the sentence at the top of the step is made from. */
export interface SayIn {
  kind: RepKind;
  pick: RepPick;
  day: Report['day'];
  /** How many pass the conditions, and how many go in. */
  pass: number;
  rows: number;
  /** A table 2, 3…: it has the day of the first table. */
  sub?: boolean;
}

/** How many go in now, in one sentence: «Μπαίνουν 42 στρατιώτες, για αύριο.» */
export function pickSay({ kind, pick, day, pass, rows, sub }: SayIn): string {
  const noun = kind === 'people' ? 'στρατιώτες' : rowNoun(kind);
  const when = sub ? '' : ', ' + dayWords(day);
  if (pick.mode === 'random') return 'Περνούν ' + pass + '. Μπαίνουν ' + rows + ' με κλήρωση, άλλοι κάθε φορά.';
  if (pick.mode === 'first' && rows < pass) return 'Περνούν ' + pass + '. Μπαίνουν οι πρώτοι ' + rows + when + '.';
  return 'Μπαίνουν ' + rows + ' ' + noun + when + '.';
}

/** What «Περισσότερες επιλογές» holds now, in a few words; '' = nothing is set there. */
export function moreWords(r: Pick<Report, 'kind' | 'sort' | 'pick'>, ownSort?: string): string {
  const pk = r.pick;
  const sorts = sortsOf(r.kind);
  const sort = sorts.find((x) => x.value === r.sort);
  const parts = [
    ownSort ? 'σειρά: ' + ownSort : sort && sorts[0]?.value !== r.sort ? 'σειρά: ' + sort.label.toLowerCase() : '',
    pk.always?.length ? 'πάντα μέσα ' + pk.always.length : '',
    pk.never?.length ? 'ποτέ ' + pk.never.length : '',
    // the groups exist only for a table of soldiers (the step shows them only there)
    (r.kind === 'people' || r.kind === 'weapon') && pk.or?.length ? pk.or.length + 1 + ' ομάδες όρων' : '',
    pk.stNew ? 'μόνο όσα δηλώθηκαν τη μέρα' : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

/** The kinds with a count on «Ποιους αφορά». */
export type CountKind = Exclude<RepKind, 'blank'>;
const COUNT_KINDS: CountKind[] = ['people', 'cadre', 'status', 'duty', 'weapon', 'wmove'];

/** How many rows a form of each kind has on the day `d` with no condition (the numbers under the choices). */
export const kindCounts = (state: AppState, d: string): Record<CountKind, number> =>
  COUNT_KINDS.reduce(
    (acc, kind) => {
      acc[kind] = rowsOf(state, { kind, pick: defaultPick(), sort: 'name' }, d).length;
      return acc;
    },
    {} as Record<CountKind, number>,
  );

/** The count of a kind in words: «180 σε δύναμη», «31 θέσεις τη μέρα». */
export function kindCountText(kind: CountKind, n: number): string {
  if (kind === 'people') return n + ' σε δύναμη';
  if (kind === 'cadre') return n + (n === 1 ? ' στέλεχος' : ' στελέχη');
  if (kind === 'status') return n + ' τη μέρα του χαρτιού';
  if (kind === 'duty') return n + (n === 1 ? ' θέση τη μέρα' : ' θέσεις τη μέρα');
  if (kind === 'weapon') return n + (n === 1 ? ' όπλο' : ' όπλα');
  return n + ' τη μέρα του χαρτιού';
}
