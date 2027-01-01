// Day columns of the στελέχη: on leave, punished, each status kind and each rank.
//
// Purpose: `cadreDayColumns(settings, cadreAbs, cadreList)`.
// Does NOT: change the ΗΚΑΙ count; it counts the records of the day, as the status pages list them.
// Owner layer: core/tableview (pure).
// Why: every number of «Στελέχη» can stand in a table. A member with two records of a kind counts once.
// Covering test: test/day-numbers-equality.test.ts.
import { cadreStatusOf } from '../cadre/cadre';
import { cadrePageOf, type CadrePage } from '../cadre/cadrePage';
import { CADRE_ABS, type Cadre, type CadreAbs } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import { readyCadreOf } from '../people/cadreAbsOwn';
import { cadreAbsKinds, cadreAbsOf } from '../people/kinds';
import { itemKey, listRows } from '../people/ranks';
import { liveCadreAbs } from '../people/reprimand';
import { cadreActive } from '../reports/valueCtx';
import { dayNum, nowNum } from './colHelpers';
import { PAGE } from './columnsMeta';
import type { ColDef } from './colDef';
import type { DayCtx } from './ctx';

/** The records of the day of the members in the strength; `counted` leaves out a reprimand (it is only a record). */
const ofDay = (c: DayCtx, counted: boolean): CadreAbs[] =>
  c.once('cadreAbs:' + counted, () => {
    const active = new Set(cadreActive(c.vc).map((m) => m.id));
    const all = c.c.s.cadreAbs || [];
    const list = counted ? liveCadreAbs(all, c.c.s.settings.lists) : all;
    return list.filter((a) => active.has(a.cid) && a.from <= c.d && c.d <= a.to);
  });

const members = (list: CadreAbs[]): number => new Set(list.map((a) => a.cid)).size;

const head = { section: 'Στελέχη' } as const;

const onPage = (id: string, name: string, means: string, page: CadrePage): ColDef =>
  dayNum(
    {
      ...head,
      id,
      name,
      means,
      how: 'Όσοι έχουν εκείνη τη μέρα μια τέτοια δήλωση',
      page: page === 'leave' ? PAGE.leave : PAGE.pun,
    },
    (c) => {
      const lists = c.c.s.settings.lists;
      return members(ofDay(c, true).filter((a) => cadrePageOf(cadreStatusOf(a, lists).col, lists) === page));
    },
  );

/** The kinds that show: the built-in ones, the user's own that are not hidden, and the others that a record uses. */
function kindsShown(st: Settings, abs: CadreAbs[]): [string, string, boolean][] {
  const lists = st.lists;
  const used = new Set(abs.map((a) => cadreAbsOf(a.kind, lists)?.[0]));
  const ready = readyCadreOf(lists);
  const shown = new Set(cadreAbsKinds(lists).flatMap((k) => (ready.has(k[0]) ? [] : [k[0]])));
  const builtin = new Set(CADRE_ABS.map((k) => k[0]));
  return cadreAbsKinds(lists, true)
    .filter((k) => builtin.has(k[0]) || shown.has(k[0]) || used.has(k[0]))
    .map((k) => [k[0], k[1], builtin.has(k[0]) || ready.has(k[0])]);
}

const kindColumns = (st: Settings, abs: CadreAbs[]): ColDef[] =>
  kindsShown(st, abs).map(([key, name, common]) =>
    dayNum(
      {
        ...head,
        id: 'cadre.on:' + key,
        name: 'Στελέχη: ' + name,
        means: 'Όσα στελέχη έχουν εκείνη τη μέρα «' + name + '»',
        how: 'Οι δηλώσεις της μέρας, κάθε άτομο μία φορά',
        page: PAGE.cadre,
        family: { id: 'cadre.on', label: 'Στελέχη ανά κατάσταση' },
        ...(common ? {} : { local: true as const }),
      },
      (c) => members(ofDay(c, false).filter((a) => cadreAbsOf(a.kind, c.c.s.settings.lists)?.[0] === key)),
    ),
  );

/** The ranks of the list that are not hidden, then the ranks members hold that are not in it. */
function ranksShown(st: Settings, cadre: Cadre[]): [string, string, boolean][] {
  const rows = listRows(st.lists, 'cadreRanks');
  const listed = new Map(rows.map((r) => [itemKey(r.name), r]));
  const held = cadre.filter((m) => m.active && m.rank);
  return [
    ...rows.flatMap((r): [string, string, boolean][] => (r.hidden ? [] : [[itemKey(r.name), r.name, true]])),
    ...[...new Map(held.map((m) => [itemKey(m.rank), m.rank]))].flatMap(([key, name]): [string, string, boolean][] => {
      const row = listed.get(key);
      return row && !row.hidden ? [] : [[key, name, false]];
    }),
  ];
}

const rankColumns = (st: Settings, cadre: Cadre[]): ColDef[] =>
  ranksShown(st, cadre).map(([key, name, common]) =>
    nowNum(
      {
        ...head,
        id: 'cadre.rk:' + key,
        // why: no column name ends with a dot
        name: 'Στελέχη: ' + name.replace(/\.$/, ''),
        means: 'Όσα στελέχη σε δύναμη έχουν βαθμό «' + name + '»',
        how: 'Ο βαθμός της καρτέλας τους',
        page: PAGE.cadre,
        family: { id: 'cadre.rk', label: 'Στελέχη ανά βαθμό' },
        ...(common ? {} : { local: true as const }),
      },
      (c) => cadreActive(c.vc).filter((m) => itemKey(m.rank || '') === key).length,
    ),
  );

export const cadreDayColumns = (st: Settings, abs: CadreAbs[], cadre: Cadre[]): ColDef[] => [
  onPage('cadre.leave', 'Στελέχη σε άδεια', 'Όσα στελέχη έχουν εκείνη τη μέρα άδεια', 'leave'),
  onPage('cadre.punished', 'Στελέχη σε ποινή', 'Όσα στελέχη εκτίουν εκείνη τη μέρα ποινή', 'pun'),
  ...kindColumns(st, abs),
  ...rankColumns(st, cadre),
];
