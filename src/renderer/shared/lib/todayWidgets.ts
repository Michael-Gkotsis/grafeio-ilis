// The registry of «Σήμερα»: every widget, tile and job kind, in one file.
//
// Purpose: `WIDGETS` (the cards the page can draw, with their sizes and when each shows), the tiles of «Κάνε κάτι τώρα»
//   and of «Η Ίλη τώρα», `JOB_KINDS` (the switches of the job list), and the open rules the page and its layout share.
// Does NOT: draw (pages/today/ui/widgets.tsx has one draw function for each id), read the stored page (core/today) or
//   know which views of «Αναλύσεις» exist (`view:<id>` is not a line of the list).
// Owner layer: renderer/shared/lib (pure, no React). Why: the settings page needs the list too, and a page may not import
//   a page. A new card = one line in `WIDGETS` and its draw function; a new job = a `kind` of `JOB_KINDS`.
// Covering test: test/today-layout.test.ts.
import { isUnit } from '../../../core/model/mode';
import type { Settings } from '../../../core/model/settings';
import type { WidgetSize } from '../../../core/model/todayPage';
import type { OrgFile } from '../../../core/org';
import { toParentTitle } from '../../../core/org/tiers';
import { HK, UNIT } from '../../../shared/unit';
import { fnShown, sideShown, sidesOf, type Fn } from './functions';
import { nowTitle } from './officeWords';
import { isShown } from './shown';

/** A tile of «Κάνε κάτι τώρα». */
export type TileKey = 'declare' | 'forms' | 'outs' | 'hkai' | 'guard' | 'arms' | 'cduty';
/** A box of «Η Ίλη τώρα». */
export type NowKey = 'dyn' | 'present' | 'kol' | 'away' | 'weapons';

/** One tile of a widget that has tiles. */
export interface TileDef<K extends string = string> {
  key: K;
  label: (st: Settings) => string;
  /** The function rule only; the page also judges what depends on the day (papers, read only, no number). */
  shown: (st: Settings) => boolean;
}

/** One widget. */
export interface WidgetDef {
  id: string;
  /** @param org - the office tree, for the words that name a level */
  label: (st: Settings, org?: OrgFile | null) => string;
  sizes: readonly WidgetSize[];
  /** The size when the stored one is missing or not allowed. */
  size: WidgetSize;
  shown: (st: Settings) => boolean;
  tiles?: readonly TileDef[];
}

/** «Δήλωσε…» has something to declare: a status page of an open side, or an exit of a soldier. */
function canDeclare(st: Settings): boolean {
  const pages: Fn[] = ['records.med', 'records.pun', 'records.leave', 'records.kin'];
  const pageOpen = pages.some((f) => fnShown(st, f, 'p') || fnShown(st, f, 'c'));
  return pageOpen || (sideShown(st, 'p') && fnShown(st, 'outs'));
}

/** Tiles that declare something or make papers: not in a child office shown read only. */
const ACTING: readonly TileKey[] = ['declare', 'forms', 'guard', 'arms', 'cduty'];

const orList = (w: string[]): string =>
  w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' ή ' + w[w.length - 1];
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** «Δήλωσε άδεια, ιατρικό ή ποινή»: only what has an open status page; a tip with the same rule. */
export function declareWords(st: Settings): [label: string, tip: string] {
  const open = (f: Fn) => fnShown(st, f, 'p') || fnShown(st, f, 'c');
  const [leave, med, pun] = [open('records.leave'), open('records.med'), open('records.pun')];
  const out = sideShown(st, 'p') && fnShown(st, 'outs');
  const named = [...(leave ? ['άδεια'] : []), ...(med ? ['ιατρικό'] : []), ...(pun ? ['ποινή'] : [])];
  const tip = [...(med ? ['Ιατρικό'] : []), ...(leave ? ['άδεια'] : []), ...(out ? ['έξοδος', 'ΔΝ'] : [])];
  const all = [...tip, ...(pun ? ['ποινή'] : [])];
  return [
    'Δήλωσε ' + (named.length ? orList(named) : 'κατάσταση'),
    all.length ? capital(orList(all)) + ', για έναν ή πολλούς' : '',
  ];
}

/** The tiles of «Κάνε κάτι τώρα», in the order of the page with no layout. */
export const DO_TILES: readonly TileDef<TileKey>[] = [
  { key: 'declare', label: (st) => declareWords(st)[0], shown: canDeclare },
  { key: 'forms', label: () => 'Τα χαρτιά της μέρας', shown: (st) => fnShown(st, 'reports') },
  { key: 'outs', label: () => 'Εξοδούχοι σήμερα', shown: (st) => isShown(st, 'outs') },
  { key: 'hkai', label: () => HK() + ' σήμερα', shown: (st) => isShown(st, 'hkai') },
  { key: 'guard', label: () => 'Υπηρεσίες', shown: (st) => fnShown(st, 'guard') },
  {
    key: 'arms',
    label: () => 'Έξοδος και επιστροφή όπλων',
    shown: (st) => fnShown(st, 'weapons', 'p') && fnShown(st, 'weapons.moves'),
  },
  { key: 'cduty', label: () => 'Υπηρεσίες στελεχών', shown: (st) => sideShown(st, 'c') && fnShown(st, 'cadre.duty') },
];

const always = (): boolean => true;

/** Every tile of «Κάνε κάτι τώρα» that is open now, in the fixed order, with no limit. */
export const openTiles = (st: Settings, papers: number, readOnly: boolean): TileKey[] =>
  DO_TILES.filter((t) => t.shown(st) && !(readOnly && ACTING.includes(t.key)) && (t.key !== 'forms' || papers > 0)).map(
    (t) => t.key,
  );

/**
 * The tiles of «Κάνε κάτι τώρα» with no stored choice, at most four.
 * @param papers - the open papers of the day (`dayItems`), for «Τα χαρτιά της μέρας»
 * @param readOnly - a child office: nothing that declares or makes papers
 */
export const tileKeys = (st: Settings, papers: number, readOnly: boolean): TileKey[] =>
  openTiles(st, papers, readOnly).slice(0, 4);

/** The boxes of «Η Ίλη τώρα», in the order of the page with no layout (which of them has a number is model/nowBoxes.ts). */
export const NOW_TILES: readonly TileDef<NowKey>[] = [
  { key: 'dyn', label: () => 'Δύναμη', shown: (st) => isShown(st, 'strength') },
  { key: 'present', label: () => 'Παρόντες', shown: (st) => isShown(st, 'strength') },
  { key: 'kol', label: () => 'Κωλυόμενοι', shown: (st) => isShown(st, 'strength') },
  { key: 'away', label: () => 'Απόντες', shown: (st) => isShown(st, 'strength') },
  { key: 'weapons', label: () => 'Όπλα εκτός', shown: (st) => isShown(st, 'weapons', 'moves') },
];

// With «Στρατιώτες» closed the same cards count the cadre: then the function counts, else the screen.
/** «Απόντες» and «Κωλυόμενοι». */
export const awayOpen = (st: Settings): boolean =>
  sidesOf(st) === 'c' ? fnShown(st, 'strength') : isShown(st, 'strength');
/** The seats of the soldiers' duties show in «Υπηρεσίες σήμερα». */
export const dutySeatsOpen = (st: Settings): boolean => sideShown(st, 'p') && fnShown(st, 'guard');
/** The services of the στελέχη show in «Υπηρεσίες σήμερα». */
export const cadreDutiesOpen = (st: Settings): boolean => sideShown(st, 'c') && fnShown(st, 'cadre.duty');
/** «Σημειώσεις», the card and the jobs. */
export const notesOpen = (st: Settings): boolean => isShown(st, 'notes');
/** «Λήγουν». */
export const endsOpen = (st: Settings): boolean =>
  sidesOf(st) === 'c' ? fnShown(st, 'ends') : fnShown(st, 'ends', 'p');
/** «Τέλος άδειας». */
export const endedOpen = (st: Settings): boolean => fnShown(st, 'records.leave', 'p');
/** «Κινήσεις». */
export const movesOpen = (st: Settings): boolean => isUnit(st) && fnShown(st, 'records.kin', 'p');
/** «Προς τη Μονάδα» (drawn only with an office above). */
export const parentOpen = (st: Settings): boolean => isShown(st, 'exchange');

const HALF: readonly WidgetSize[] = ['m', 'l'];
const ANY: readonly WidgetSize[] = ['s', 'm', 'l'];

/** Every widget of «Σήμερα». */
export const WIDGETS: readonly WidgetDef[] = [
  { id: 'do', label: () => 'Κάνε κάτι τώρα', sizes: HALF, size: 'm', shown: always, tiles: DO_TILES },
  {
    id: 'now',
    label: (_st, org) => nowTitle(UNIT().nom, org?.self),
    sizes: HALF,
    size: 'm',
    shown: always,
    tiles: NOW_TILES,
  },
  { id: 'jobs', label: () => 'Οι δουλειές της μέρας', sizes: HALF, size: 'l', shown: always },
  {
    id: 'duties',
    label: () => 'Υπηρεσίες σήμερα',
    sizes: ANY,
    size: 'm',
    shown: (st) => dutySeatsOpen(st) || cadreDutiesOpen(st),
  },
  { id: 'notes', label: () => 'Σημειώσεις', sizes: ANY, size: 'm', shown: notesOpen },
  { id: 'away', label: () => 'Απόντες σήμερα', sizes: ANY, size: 'm', shown: awayOpen },
  { id: 'kol', label: () => 'Κωλυόμενοι', sizes: ANY, size: 'm', shown: awayOpen },
  { id: 'backs', label: () => 'Ποιοι γυρίζουν και πότε', sizes: ANY, size: 'm', shown: always },
  { id: 'ends', label: () => 'Λήγουν', sizes: ANY, size: 'm', shown: endsOpen },
  { id: 'endedToday', label: () => 'Τέλος άδειας', sizes: HALF, size: 'm', shown: endedOpen },
  { id: 'moves', label: () => 'Κινήσεις', sizes: HALF, size: 'm', shown: movesOpen },
  {
    id: 'parent',
    label: (_st, org) => (org?.parent ? toParentTitle(org.parent) : 'Προς τη Μονάδα'),
    sizes: HALF,
    size: 'm',
    shown: parentOpen,
  },
];

const VIEW = 'view:';
/** The widget id of a view of «Αναλύσεις». */
export const viewWidgetId = (id: string): string => VIEW + id;
/** The view id of a widget id, or null when it is not a view. */
export const viewIdOf = (widget: string): string | null =>
  widget.startsWith(VIEW) && widget.length > VIEW.length ? widget.slice(VIEW.length) : null;

// The open rules of the jobs: the job makers (pages/today/model) and the switches of Ρυθμίσεις › Σήμερα ask the same.
export const seatsOpen = (st: Settings): boolean => isShown(st, 'guard');
export const cadreDutyOpen = (st: Settings): boolean => isShown(st, 'cadre', 'duty');
export const requestsOpen = (st: Settings): boolean => fnShown(st, 'records.req', 'p');
export const dutyArmsOpen = (st: Settings): boolean => isShown(st, 'weapons', 'moves');
export const vehicleCareOpen = (st: Settings): boolean => isShown(st, 'vehicles');
export const armsCareOpen = (st: Settings): boolean =>
  isShown(st, 'weapons', 'mitroo') || isShown(st, 'weapons', 'yliko');
export const bedsOpen = (st: Settings): boolean => fnShown(st, 'rooms');
export const ranksOpen = (st: Settings): boolean => isShown(st, 'cadre');
export const endJobsOpen = (st: Settings): boolean => isShown(st, 'ends');

/** One switch of the list of jobs. */
export interface JobKindDef {
  id: string;
  label: string;
  /** It can never be switched off (work that another office waits for). */
  keep?: true;
  /** Missing = always: the switch shows only while the function is open. */
  shown?: (st: Settings) => boolean;
}

const papersOpen = (st: Settings): boolean => ['guard', 'hkai', 'outs'].some((v) => isShown(st, v));
const maintOpen = (st: Settings): boolean => vehicleCareOpen(st) || armsCareOpen(st);

/** The kind of a job. */
export type JobKind =
  | 'seats'
  | 'rules'
  | 'cduty'
  | 'papers'
  | 'ends'
  | 'leaving'
  | 'req'
  | 'notes'
  | 'arms'
  | 'maint'
  | 'beds'
  | 'ranks'
  | 'usb'
  | 'offices';

/** The kinds of the jobs. */
export const JOB_KINDS: readonly (JobKindDef & { id: JobKind })[] = [
  { id: 'seats', label: 'Κενές θέσεις', shown: seatsOpen },
  { id: 'rules', label: 'Θέσεις εκτός κανόνων', shown: seatsOpen },
  { id: 'cduty', label: 'Υπηρεσίες στελεχών', shown: cadreDutyOpen },
  { id: 'papers', label: 'Χαρτιά της μέρας', shown: papersOpen },
  { id: 'ends', label: 'Λήξεις', shown: endJobsOpen },
  { id: 'leaving', label: 'Ποιοι φεύγουν' },
  { id: 'req', label: 'Αιτήσεις', shown: requestsOpen },
  { id: 'notes', label: 'Σημειώσεις', shown: notesOpen },
  { id: 'arms', label: 'Όπλα υπηρεσίας', shown: dutyArmsOpen },
  { id: 'maint', label: 'Συντηρήσεις', shown: maintOpen },
  { id: 'beds', label: 'Κρεβάτια', shown: bedsOpen },
  { id: 'ranks', label: 'Νέοι βαθμοί', shown: ranksOpen },
  { id: 'usb', label: 'Αντίγραφο σε USB' },
  { id: 'offices', label: 'Άλλα γραφεία', keep: true },
];

/** A kind that no stored page can switch off. */
export const isKeepKind = (kind: string): boolean => JOB_KINDS.some((k) => k.id === kind && !!k.keep);
