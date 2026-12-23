// The app states that feed a column of the ΗΚΑΙ: leave kinds, medical and penalty types, move reasons, cadre absences, duties.
//
// Purpose: `hkFeeds(settings)` lists every app state with the ΗΚΑΙ column it counts in NOW, read from today's settings
//   with the same readers the count uses (`typeHkOf`, `leaveCol`, `moveChoice`, `cadreAbsKinds`, `svcColOf`, `stepColOf`);
//   `HkFeed.edit` says whether the user can change that column (and how), else `note` says why not.
// Does NOT: count anybody (hkStates.ts), change a setting (hkStateEdit.ts) or store anything: it derives it all.
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: PC.6a (Michael 15/12, mockup C12): the page «Στήσιμο › Καταστάσεις» shows, for each ΗΚΑΙ column, what feeds it.
// Covering test: test/pc6a-hk-states.test.ts.
import { allBlocks } from '../duty/capability';
import { STEP_COL, kolColsOf, stepColOf } from '../model/kol';
import type { Settings } from '../model/settings';
import type { TypeKey } from '../model/status';
import { absKeysOf, isAbsCol, isKolCol, kolKeysOf, svcColOf, typeHkOf } from '../people/hkRows';
import {
  LEAVE_AWAY_NO_COL,
  LEAVE_NO_COL,
  MOVE_OUT,
  cadreAbsKinds,
  leaveCol,
  leaveNameKey,
  moveChoice,
} from '../people/kinds';
import { itemKey, listRows } from '../people/ranks';

/** The family of an app state. */
export type FeedKind = 'type' | 'leave' | 'move' | 'cadre' | 'svc' | 'csvc' | 'step' | 'kol';
/** How the column of a state can be changed: the base-status table, the ΣΤΕΠ column, or an own list item. */
export type FeedEdit = 'type' | 'step' | 'item';
/** The lists whose own items carry a column. */
export type FeedList = 'leaveKinds' | 'moveWhys' | 'cadreAbs';

/** One app state and the column it counts in (`col`: a column key, `-` present everywhere, `-a` absent in the app only, '' none). */
export interface HkFeed {
  id: string;
  kind: FeedKind;
  name: string;
  own: boolean;
  col: string;
  edit: FeedEdit | null;
  type?: TypeKey;
  list?: FeedList;
  /** The name of the own list item. */
  item?: string;
  /** Why a state cannot be changed here (words of the screen). */
  note?: string;
}

/** The base statuses that have a column, in the order of the card «Στήλη ΗΚΑΙ ανά κατάσταση». */
const TYPE_FEEDS: [TypeKey, string][] = [
  ['EY', 'Ελεύθεροι υπηρεσίας (ΕΥ)'],
  ['PUN', 'Ποινές (κάθε είδος)'],
  ['NOS', 'Νοσοκομείο'],
  ['LEAVE', 'Κανονική άδεια, ΑΜΔ, ΥΕΘΑ'],
  ['HON', 'Τιμητική άδεια'],
  ['SICK', 'Αναρρωτική άδεια'],
  ['AGN', 'Άγνοια'],
  ['LIP', 'Λιποταξία'],
  ['ADK', 'Αδικαιολόγητη απουσία'],
  ['APS', 'Απόσπαση'],
];
/** The words of a state that cannot be changed here. */
export const FIXED_NOTE = 'σταθερό';
const SVC_NOTE = 'αλλάζει από την υπηρεσία';
const KOL_NOTE = 'διαλέγεται σε κάθε δήλωση';

const typeFeeds = (st: Settings): HkFeed[] =>
  TYPE_FEEDS.flatMap(([type, name]) => {
    const col = typeHkOf(type, st.lists);
    return col
      ? [{ id: 'type:' + type, kind: 'type' as const, name, own: false, col, edit: 'type' as const, type }]
      : [];
  });

// «Ειδική» always counts in the Ειδικές (`leaveCol`); the user's own kinds choose their column
const leaveFeeds = (st: Settings): HkFeed[] => {
  const own = listRows(st.lists, 'leaveKinds', { border: !!st.border }).filter((r) => !r.builtin);
  return [
    {
      id: 'leave:' + leaveNameKey('Ειδική'),
      kind: 'leave',
      name: 'Ειδική άδεια',
      own: false,
      col: 'eid',
      edit: null,
      note: FIXED_NOTE,
    },
    ...own.map(
      (r): HkFeed => ({
        id: 'leave:' + leaveNameKey(r.name),
        kind: 'leave',
        name: r.name,
        own: true,
        col: leaveCol(r.name, st.lists),
        edit: 'item',
        list: 'leaveKinds',
        item: r.name,
      }),
    ),
  ];
};

// a move reason that keeps the man in the strength; «Εκτός δύναμης» ones are not a column
const moveFeeds = (st: Settings): HkFeed[] =>
  listRows(st.lists, 'moveWhys')
    .filter((r) => !r.builtin && moveChoice(r.name, st.lists) !== MOVE_OUT)
    .map((r) => ({
      id: 'move:' + itemKey(r.name),
      kind: 'move' as const,
      name: r.name,
      own: true,
      col: moveChoice(r.name, st.lists),
      edit: 'item' as const,
      list: 'moveWhys' as const,
      item: r.name,
    }));

const cadreFeeds = (st: Settings): HkFeed[] => {
  const own = new Set(
    listRows(st.lists, 'cadreAbs', { border: !!st.border })
      .filter((r) => !r.builtin)
      .map((r) => itemKey(r.name)),
  );
  return cadreAbsKinds(st.lists, true).map(([code, name, col]) => {
    const mine = own.has(itemKey(name));
    const base = { id: 'cadre:' + code, kind: 'cadre' as const, name, own: mine, col };
    return mine
      ? { ...base, edit: 'item' as const, list: 'cadreAbs' as const, item: name }
      : { ...base, edit: null, note: FIXED_NOTE };
  });
};

// services of soldiers and of the cadre, one feed for each column they count in
function dutyFeeds(st: Settings): HkFeed[] {
  const soldiers = new Map<string, string[]>();
  for (const b of allBlocks(st)) {
    const col = svcColOf(b.kind, b.hkCol, st.lists);
    soldiers.set(col, [...(soldiers.get(col) || []), b.name]);
  }
  const cadre = new Map<string, string[]>();
  for (const g of st.cadreDuty?.groups || [])
    for (const v of g.services || []) {
      const c = v.hkCol;
      if (c && (isKolCol(c, st.lists) || isAbsCol(c, st.lists))) cadre.set(c, [...(cadre.get(c) || []), v.name]);
    }
  const list = (names: string[]) =>
    names.slice(0, 4).join(', ') + (names.length > 4 ? ' και ' + (names.length - 4) + ' ακόμα' : '');
  return [
    ...[...soldiers].map(
      ([col, names]): HkFeed => ({
        id: 'svc:' + col,
        kind: 'svc',
        name: 'Υπηρεσίες: ' + list(names),
        own: false,
        col,
        edit: null,
        note: SVC_NOTE,
      }),
    ),
    ...[...cadre].map(
      ([col, names]): HkFeed => ({
        id: 'csvc:' + col,
        kind: 'csvc',
        name: 'Υπηρεσίες στελεχών: ' + list(names),
        own: false,
        col,
        edit: null,
        note: SVC_NOTE,
      }),
    ),
  ];
}

/**
 * Every app state with the column it counts in now. A declared κωλυόμενος takes the column of each declaration, so it is
 * listed on every prevented column as a state that cannot be changed here.
 * @see test/pc6a-hk-states.test.ts
 */
export function hkFeeds(st: Settings): HkFeed[] {
  const step = stepColOf(st.lists, STEP_COL);
  return [
    ...typeFeeds(st),
    ...leaveFeeds(st),
    ...moveFeeds(st),
    ...cadreFeeds(st),
    { id: 'step', kind: 'step', name: 'ΣΤΕΠ (εισαγωγή)', own: false, col: step || '', edit: 'step' },
    ...dutyFeeds(st),
    ...kolColsOf(st.lists).map(
      ([col]): HkFeed => ({
        id: 'kol:' + col,
        kind: 'kol',
        name: 'Δηλώσεις κωλυόμενου',
        own: false,
        col,
        edit: null,
        note: KOL_NOTE,
      }),
    ),
  ];
}

/** True when the state makes no ΗΚΑΙ column count: `-` (present everywhere) or `-a` (absent in the app, present in the ΗΚΑΙ). */
export const countsNowhere = (f: HkFeed): boolean => f.col === LEAVE_NO_COL || f.col === LEAVE_AWAY_NO_COL;

/** The keys of the columns that count people, in the order of the paper: prevented then absent, base then own, no blank column. */
export const stateColKeys = (st: Settings): string[] => [
  ...kolKeysOf(st.lists).filter((k) => k !== 'bl'),
  ...absKeysOf(st.lists),
];
/** The words of the family of a state. */
export const FEED_FAMILY: Record<FeedKind, string> = {
  type: 'Κατάσταση',
  leave: 'Είδος άδειας',
  move: 'Λόγος κίνησης',
  cadre: 'Κατάσταση στελέχους',
  svc: 'Υπηρεσία',
  csvc: 'Υπηρεσία στελεχών',
  step: 'ΣΤΕΠ',
  kol: 'Κωλυόμενος',
};
