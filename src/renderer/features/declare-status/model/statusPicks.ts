// The list of statuses the declaration offers, and the fixed words of its steps.
// Purpose: `CATS`/`CAT_NAME` (the groups), `STEPS` and `ORDER_STATUS_FIRST` (the four steps and their order),
//   `statusPicks` (every kind of leave and penalty, and the user's own medical kinds, as one list).
// Does NOT: know which one is chosen or filter by the search text (`deriveDeclare` does); no React, no store.
// Owner layer: renderer/features/declare-status. Why: moved verbatim out of screens/people.ts so the dialog files
//   stay under the size limit.
// Covering test: test/screens-dialogs-forms.test.ts (step 2 snapshot), test/status-fix.test.ts.
import type { ListItem } from '../../../../core/model/lists';
import { itemKey } from '../../../../core/people/ranks';
import { DIA_MOVE } from '../../../../core/people/readyItems';
import type { ReadyKind } from '../../../entities/leave-limit';
import { PUN_KINDS } from '../../../../core/model/status';
import { TYPES, TYPE_KEYS, type Status, type TypeKey } from '../../../../shared/domain';
import { punApplyNote, punLbl } from '../../../../shared/punish';
import { leavePhrase } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';

/** The groups of statuses, in the order the list shows them: [key, Greek title]. */
export const CATS: [string, string][] = [
  ['med', 'Ιατρικά'],
  ['abs', 'Απουσίες'],
  ['out', 'Έξοδος'],
  ['other', 'Άλλα'],
  ['pun', 'Ποινή'],
  ['kol', 'Κωλυόμενος'],
];

/** Group key -> Greek title. */
export const CAT_NAME: Record<string, string> = Object.fromEntries(CATS);

/**
 * The four steps of the declaration: first the soldier, then the status (for medical ones, one or several), then from
 * when to when with a remark, and last what will change.
 * @decision Michael 17/10 and 18/10.
 */
export const STEPS = ['Στρατιώτης', 'Κατάσταση', 'Πότε', 'Τι θα αλλάξει'];

/**
 * Step order when the dialog opens from «Ιατρικά και ποινές» (+ Ιατρικό, + Ποινή): the status first, then the soldiers
 * one by one.
 * @decision Michael 18/10.
 */
export const ORDER_STATUS_FIRST = [2, 1, 3, 4];

/** One row of the status list. */
export interface StatusPick {
  /** `TYPE`, `LEAVE:<kind>`, `PUN:<kind>` or `m:<own medical name>`. */
  key: string;
  cat: string;
  type: TypeKey;
  kind?: string;
  short: string;
  long: string;
  help: string;
  /** Under the heading «Σπάνιες» of its group. */
  rare?: boolean;
  /** At the end of its group («Άτυπη»). */
  last?: boolean;
  /** Under the heading «Άλλη ποινή»: not a main penalty of this category. */
  other?: boolean;
}

/** A line of help under a status: what it does in practice (from `statSummary`). */
export type PickSummary = (s: Pick<Status, 'type' | 'kind'>) => string;

const ownMedPick = (m: ListItem, sum: PickSummary): StatusPick => ({
  key: 'm:' + m.name,
  cat: 'med',
  type: m.like as TypeKey,
  kind: m.name,
  short: m.name + (m.note ? ' (σημείωση)' : ''),
  long: m.note ? 'Μόνο σημείωση' : m.warn ? 'Μόνο προειδοποίηση' : 'Δικό σου ιατρικό',
  help: m.note
    ? 'Δεν αλλάζει υπηρεσίες, έξοδο, ΗΚΑΙ και Δύναμη'
    : sum({ type: m.like as TypeKey, kind: m.name }) + (m.warn ? ' · προειδοποίηση όταν μπαίνει σε υπηρεσία' : ''),
});

// the main penalties of each category, in the order they show (ΠΔ 48/2022, άρθρα 42 and 43)
const MAIN_CON = ['Στέρηση εξόδου', 'Κράτηση', 'Φυλάκιση'];
const MAIN_PRO = ['Επίπληξη', 'Περιορισμός', 'Κράτηση', 'Φυλάκιση'];
const BUILT_IN = [...PUN_KINDS, 'Επίπληξη'];

/** The penalty kinds with the main ones first (the user's own always with them), the rest marked `other`. */
function punRows(kinds: string[], pro: boolean): { name: string; other: boolean }[] {
  const main = pro ? MAIN_PRO : MAIN_CON;
  const rank = (n: string) => (main.includes(n) ? main.indexOf(n) : BUILT_IN.includes(n) ? main.length + 1 : main.length);
  return [...kinds]
    .sort((a, b) => rank(a) - rank(b))
    .map((name) => ({ name, other: BUILT_IN.includes(name) && !main.includes(name) }));
}

/** A move reason that keeps the man in the strength, as a status: the secondment `APS` with the reason as its kind. */
const movePick = (name: string, sum: PickSummary): StatusPick => ({
  key: 'APS:' + name,
  cat: 'other',
  type: 'APS',
  kind: name,
  short: name,
  long: itemKey(name) === itemKey(DIA_MOVE.name) ? name : name + ' (απόσπαση)',
  help: sum({ type: 'APS', kind: name }),
});

/**
 * All statuses in one list: every kind of leave and penalty on its own, and the user's own medical kinds next to the
 * built-in ones.
 * @param punKinds - the penalty kinds of the user's lists
 * @param leaveKinds - the leave kinds of the user's lists
 * @param meds - the user's own medical kinds (Ρυθμίσεις › Υπηρεσίες και αργίες)
 * @param sum - the one-line help of a status
 * @param moves - the move reasons that keep the man in the strength («ΣΧΟΛΕΙΟ»…): each is a secondment with that reason (PR 2.5, P-058)
 * @param ready - the ready leave kinds: their badge; «Άτυπη» goes last and the rare ones under «Σπάνιες»
 * @param pro - every chosen man is an ΕΠΟΠ: the main penalties are those of άρθρο 42
 * @decision Michael 23/12: the nine other leaves of the ΚΥΑ.
 * @decision Michael 18/10: the own medical kinds come after the last built-in medical status.
 * @decision Michael 4/11: «Μόνο σημείωση».
 */
export function statusPicks(
  punKinds: string[],
  leaveKinds: string[],
  meds: ListItem[],
  sum: PickSummary,
  moves: string[] = [],
  ready: ReadyKind[] = [],
  pro = false,
): StatusPick[] {
  const lastMed = TYPE_KEYS.filter((x) => TYPES[x].cat === 'med').slice(-1)[0];
  const leaveOf = (n: string, c: string): StatusPick => {
    const r = ready.find((x) => x.name === n);
    const away = r?.away && !r.rare;
    return {
      key: 'LEAVE:' + n,
      cat: c,
      type: 'LEAVE',
      kind: n,
      short: r ? r.badge : n === 'Κανονική' ? TYPES.LEAVE.label : n,
      long: leavePhrase({ type: 'LEAVE', kind: n }),
      help: away
        ? 'Λείπει, αλλά στην ' + HK() + ' μετρά παρών · Δεν χρεώνεται πουθενά'
        : sum({ type: 'LEAVE', kind: n }),
      ...(r?.rare ? { rare: true } : {}),
      ...(away ? { last: true } : {}),
    };
  };
  const weight = (x: StatusPick) => (x.rare || x.other ? 2 : x.last ? 1 : 0);
  const all = CATS.flatMap(([c]) =>
    TYPE_KEYS.filter((x) => TYPES[x].cat === c).flatMap((k): StatusPick[] => {
      const t = TYPES[k];
      const own = c === 'med' && k === lastMed ? meds.map((m) => ownMedPick(m, sum)) : [];
      if (k === 'LEAVE') return [...leaveKinds.map((n) => leaveOf(n, c)), ...own];
      if (k === 'PUN') {
        return [
          ...punRows(punKinds, pro).map(({ name: n, other }) => ({
            key: 'PUN:' + n,
            cat: c,
            type: k,
            kind: n,
            short: 'Ποινή',
            long: punLbl(n),
            help:
              (n === 'Επίπληξη' ? 'Μόνο καταγραφή: δεν αλλάζει υπηρεσίες, έξοδο και Δύναμη' : sum({ type: k, kind: n })) +
              ' · ' +
              punApplyNote(),
            ...(other ? { other } : {}),
          })),
          ...own,
        ];
      }
      const help =
        k === 'KOL'
          ? 'Υπηρεσία εκτός δικών μας (π.χ. ΣΤΕΠ): δεν μπαίνει στις υπηρεσίες μας· φαίνεται στη Δύναμη και στο Σήμερα, και προαιρετικά στην ' +
            HK()
          : sum({ type: k });
      const moveOwn = k === 'APS' ? moves.map((n) => movePick(n, sum)) : [];
      return [{ key: k, cat: c, type: k, short: t.label, long: t.long, help }, ...moveOwn, ...own];
    }),
  );
  // a stable sort: only «Άτυπη» and the rare ones move, to the end of their group
  return all.sort((a, b) => (a.cat === b.cat ? weight(a) - weight(b) : 0));
}
