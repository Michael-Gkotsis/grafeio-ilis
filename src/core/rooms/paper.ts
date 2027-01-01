// What the printed papers of the θάλαμοι say: the list beside a κάτοψη, «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ» and «ΚΑΡΤΕΛΑΚΙΑ».
//
// Purpose: `RoomPaper` (what the user chose), `paperRooms` (the θάλαμοι to tick), `planLines`, `planFoot`, `planTitle`,
//   `coverTable` and `labelsOf`, all as plain rows of CAPITAL texts.
// Does NOT: draw the picture (renderer/pages/rooms/model/paperSvg.ts), lay out a sheet (paperLayout.ts,
//   main/excelRooms.ts) or count again what coverage.ts counts.
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the window, the picture and the Excel must say the same names and numbers.
// @decision Michael 1/1/2027: «and this to be printable».
// Covering test: test/room-paper.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { fullName, shortName } from '../model/person';
import type { RoomItem, RoomPlan, WhoRef } from '../model/roomPlan';
import { roomLong, roomPaperWord } from '../model/roomNames';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { coverageOf, unroomed, type CoverCount, type CoverRow } from './coverage';
import { slotCode } from './pieces';
import { planName } from './plans';
import { roomIndex, type SlotAt } from './roomIndex';
import { tonightCount } from './tonight';

/** What the user asks to print. */
export type RoomWhat = 'plan' | 'cover' | 'labels';

/**
 * One print job of the θάλαμοι. `rooms` = the keys of {@link paperRooms}. `day` = the day of the paper (of «ΑΠΟΨΕ»).
 * `pics` = the drawings as base64 PNG (no prefix), one for each κάτοψη of a 'plan' job.
 * `scope` = whose data, when another office is on the screen: an office id, 'ALL' or `sub:<id>`; missing = this office.
 * `only` = the side of the switch of a total (its paper has no list of ticked θάλαμοι).
 */
export interface RoomPaper {
  what: RoomWhat;
  rooms: string[];
  day: ISODate;
  /** 'plan': false = «Κενή κάτοψη» (no names, cells to write by hand). */
  names?: boolean;
  /** 'plan': false = only the drawing. */
  list?: boolean;
  /** 'labels': which places get a label, and whether the free ones do. */
  beds?: boolean;
  lockers?: boolean;
  free?: boolean;
  pics?: { plan: string; png: string }[];
  scope?: string;
  only?: 's' | 'c';
}

/** One θάλαμος the user can tick. `plan` missing = soldiers' θάλαμος with people and no κάτοψη (only in the cover). */
export interface PaperRoom {
  key: string;
  kind: 's' | 'c';
  name: string;
  plan?: RoomPlan;
}

const keyOf = (r: CoverRow): string => r.plan ?? 'r' + r.room;

/** Every θάλαμος of the cover, soldiers by number and then the ones of the cadre. */
export function paperRooms(s: AppState): PaperRoom[] {
  const plans = new Map((s.roomPlans ?? []).map((p) => [p.id, p]));
  return coverageOf(s).rows.map((r) => ({ key: keyOf(r), kind: r.kind, name: r.name, plan: plans.get(r.plan ?? '') }));
}

/** The κατόψεις among the ticked keys, in the order of {@link paperRooms}. */
export const paperPlans = (s: AppState, keys: readonly string[]): RoomPlan[] =>
  paperRooms(s).flatMap((r) => (r.plan && keys.includes(r.key) ? [r.plan] : []));

/** «ΚΑΤΟΨΗ ΘΑΛΑΜΟΥ 3»; «ΚΑΤΟΨΗ: ΥΔΜ» for a θάλαμος with its own name. */
export function planTitle(s: Pick<AppState, 'settings'>, plan: RoomPlan): string {
  const name = upper(planName(s, plan));
  const plain = plan.kind === 's' && name === upper('Θάλαμος ' + plan.room);
  return plain ? 'ΚΑΤΟΨΗ ΘΑΛΑΜΟΥ ' + plan.room : 'ΚΑΤΟΨΗ: ' + name;
}

/** «Θ3», or the θάλαμος' own name. */
const roomShort = (s: Pick<AppState, 'settings'>, plan: RoomPlan): string =>
  plan.kind === 's' ? roomPaperWord(s.settings, plan.room) || upper(planName(s, plan)) : upper(planName(s, plan));

type People = Pick<AppState, 'people' | 'cadreList'>;

/** «ΑΛΕΞΙΟΥ Ν.»; a στέλεχος also has the rank. */
export function shortWho(s: People, who: WhoRef): string {
  const id = who.slice(2);
  if (who.startsWith('p:')) {
    const p = s.people.find((x) => x.id === +id);
    return p ? upper(shortName(p)) : '';
  }
  const c = s.cadreList.find((x) => x.id === id);
  if (!c) return '';
  return upper([rankTxt(c), c.last, c.first && c.first.charAt(0) + '.'].filter(Boolean).join(' '));
}

/** «ΣΤΡ ΑΛΕΞΙΟΥ ΝΙΚΟΛΑΟΣ». */
function fullWho(s: People, who: WhoRef): string {
  const id = who.slice(2);
  if (who.startsWith('p:')) {
    const p = s.people.find((x) => x.id === +id);
    return p ? upper(`${rankTxt(p)} ${fullName(p)}`.trim()) : '';
  }
  const c = s.cadreList.find((x) => x.id === id);
  return c ? upper(`${rankTxt(c)} ${c.last} ${c.first ?? ''}`.trim()) : '';
}

const natural = new Intl.Collator('el', { numeric: true });
const slotsOfPlan = (s: AppState, plan: RoomPlan): SlotAt[] =>
  roomIndex(s).slots.filter((at) => at.plan.id === plan.id);
const byNo = (a: string | undefined, b: string | undefined) => natural.compare(a ?? '', b ?? '');
/** The levels of the beds, by the number of the bed and then from the top. */
export const bedSlots = (s: AppState, plan: RoomPlan): SlotAt[] =>
  slotsOfPlan(s, plan)
    .filter((at) => at.bed)
    .sort((a, b) => byNo(a.item.no, b.item.no) || a.i - b.i);
const doorSlots = (s: AppState, plan: RoomPlan): SlotAt[] =>
  slotsOfPlan(s, plan)
    .filter((at) => !at.bed)
    .sort((a, b) => byNo(a.item.slots![a.i].no, b.item.slots![b.i].no));

/** «ΧΑΛΑΣΜΕΝΟ», «ΚΡΑΤΗΜΕΝΟ: …» or ''. */
export const stateOfSlot = (item: RoomItem, i: number): string => {
  const slot = item.slots![i];
  if (slot.st === 'off') return 'ΧΑΛΑΣΜΕΝΟ';
  return slot.st === 'hold' ? upper(['ΚΡΑΤΗΜΕΝΟ', slot.txt].filter(Boolean).join(': ')) : '';
};

/** The φοριαμοί of one person as a paper in `plan` writes them: «Φ1, Φ2», «Φ3 (Θ2)» in another θάλαμος. */
function doorsOf(s: AppState, who: WhoRef, plan: RoomPlan): string {
  return (roomIndex(s).lockersOf.get(who) ?? [])
    .map((d) => slotCode(d.item, d.i) + (d.plan.id === plan.id ? '' : ` (${roomShort(s, d.plan)})`))
    .join(', ');
}

/** One line of the list beside a κάτοψη. `code` '' = a person who only has a door here. */
export interface PlanLine {
  code: string;
  name: string;
  lockers: string;
  /** No person: «ΕΛΕΥΘΕΡΟ», broken or kept. */
  empty?: true;
}

/**
 * The list of one κάτοψη: each level of each bed, then the people who only have a φοριαμός there.
 * `names` false = the blank paper: the same places with empty cells.
 */
export function planLines(s: AppState, plan: RoomPlan, names = true): PlanLine[] {
  const beds = bedSlots(s, plan);
  const inBed = new Set(beds.flatMap((at) => at.live));
  const lines = beds.map((at): PlanLine => {
    const code = slotCode(at.item, at.i);
    const state = stateOfSlot(at.item, at.i);
    if (state) return { code, name: state, lockers: '', empty: true };
    if (!names) return { code, name: '', lockers: '' };
    const who = at.live[0];
    if (!who) return { code, name: 'ΕΛΕΥΘΕΡΟ', lockers: '', empty: true };
    return { code, name: shortWho(s, who), lockers: doorsOf(s, who, plan) || '—' };
  });
  if (!names) return lines;
  const others = [...new Set(doorSlots(s, plan).flatMap((at) => at.live))].filter((w) => !inBed.has(w));
  return [...lines, ...others.map((w) => ({ code: '', name: shortWho(s, w), lockers: doorsOf(s, w, plan) }))];
}

/** «ΚΡΕΒΑΤΙΑ 19 · ΠΙΑΣΜΕΝΑ 17 · ΕΛΕΥΘΕΡΑ 2 · ΦΟΡΙΑΜΟΙ 16 · ΕΛΕΥΘΕΡΟΙ 2»; the blank paper only counts places. */
export function planFoot(s: AppState, plan: RoomPlan, names = true): string {
  const row = coverageOf(s).rows.find((r) => r.plan === plan.id)!;
  const part = (word: string, n: number, always = false) => (n || always ? [`${word} ${n}`] : []);
  const beds = part('ΚΡΕΒΑΤΙΑ', row.beds, true);
  const doors = part('ΦΟΡΙΑΜΟΙ', row.lockers, true);
  if (!names) return [...beds, ...doors].join(' · ');
  return [
    ...beds,
    ...part('ΠΙΑΣΜΕΝΑ', row.taken, true),
    ...part('ΕΛΕΥΘΕΡΑ', row.free, true),
    ...part('ΚΡΑΤΗΜΕΝΑ', row.hold),
    ...part('ΧΑΛΑΣΜΕΝΑ', row.off),
    ...doors,
    ...part('ΕΛΕΥΘΕΡΟΙ', row.lockers - row.lockersTaken, true),
  ].join(' · ');
}

/** «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ»: headings, one row for each θάλαμος and the «ΣΥΝΟΛΟ» row. Numbers are numbers. */
export interface CoverTable {
  head: string[];
  rows: (string | number)[][];
  total: (string | number)[];
  /** The indexes of the bold rows: the line of each office on the paper of a total. */
  strong?: number[];
}

/** Which of the two columns that show only when needed are there. */
export interface CoverExtra {
  hold: boolean;
  off: boolean;
}

/** The headings of «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ»; `first` = what a row is. */
export const coverHead = (first: string, extra: CoverExtra): string[] => [
  first,
  'ΚΡΕΒΑΤΙΑ',
  'ΠΙΑΣΜΕΝΑ',
  'ΕΛΕΥΘΕΡΑ',
  ...(extra.hold ? ['ΚΡΑΤΗΜΕΝΑ'] : []),
  ...(extra.off ? ['ΧΑΛΑΣΜΕΝΑ'] : []),
  'ΚΑΛΥΨΗ',
  'ΧΩΡΙΣ ΚΡΕΒΑΤΙ',
  'ΦΟΡΙΑΜΟΙ',
  'ΚΟΙΝΟΙ',
  'ΧΩΡΙΣ ΦΟΡΙΑΜΟ',
  'ΑΠΟΨΕ',
];

const percent = (n: CoverCount): string => (n.beds > n.off ? Math.round((n.taken * 100) / (n.beds - n.off)) + '%' : '');
const some = (n: number): number | string => n || '';

/** The cells of one row. A θάλαμος with no κάτοψη has only its name. */
export function coverCells(n: CoverCount, drawn: boolean, extra: CoverExtra, tonight: number): (string | number)[] {
  const num = (x: number) => (drawn ? x : '');
  return [
    num(n.beds),
    num(n.taken),
    num(n.free),
    ...(extra.hold ? [some(n.hold)] : []),
    ...(extra.off ? [some(n.off)] : []),
    percent(n),
    some(n.noBed),
    num(n.lockers),
    some(n.shared),
    some(n.noLocker),
    num(tonight),
  ];
}

const addCounts = (list: CoverCount[]): CoverCount =>
  list.reduce((a, b) => {
    const keys = Object.keys(b) as (keyof CoverCount)[];
    return Object.fromEntries(keys.map((k) => [k, (a[k] ?? 0) + (typeof b[k] === 'number' ? b[k] : 0)])) as never;
  }, {} as CoverCount);

/** The coverage of the ticked θάλαμοι; «ΑΠΟΨΕ» = who of the people with a bed there sleeps in on the night of `day`. */
export function coverTable(s: AppState, keys: readonly string[], day: ISODate): CoverTable {
  const cover = coverageOf(s);
  const shown = cover.rows.filter((r) => keys.includes(keyOf(r)));
  const tonight = tonightCount(s, day);
  const inOf = (r: CoverRow) => (r.plan ? (tonight[r.plan]?.in ?? 0) : 0);
  // the same columns as the table on the screen, so the beds of a row always add up
  const extra = { hold: shown.some((r) => r.hold > 0), off: shown.some((r) => r.off > 0) };
  // the people with no θάλαμος count only on the paper of the whole unit: they get their own row, so each column adds up
  const all = shown.length === cover.rows.length;
  const total = all ? cover.total.all : addCounts(shown);
  const rest = unroomed(total, shown);
  return {
    head: coverHead('ΘΑΛΑΜΟΣ', extra),
    rows: [
      ...shown.map((r) => [
        upper(r.plan ? r.name : roomLong(s.settings, r.room!)),
        ...coverCells(r, !!r.plan, extra, inOf(r)),
      ]),
      // its other cells are not drawn, so they are empty
      ...(rest ? [['ΧΩΡΙΣ ΘΑΛΑΜΟ', ...coverCells(rest, false, extra, 0)]] : []),
    ],
    total: [
      'ΣΥΝΟΛΟ',
      ...coverCells(
        total,
        true,
        extra,
        shown.reduce((n, r) => n + inOf(r), 0),
      ),
    ],
  };
}

/** One label: «Θ3 · 1Α», the people and the φοριαμός. */
export interface RoomLabel {
  title: string;
  line1: string;
  line2: string;
}

type LabelPick = Pick<RoomPaper, 'beds' | 'lockers' | 'free'>;

function bedLabel(s: AppState, at: SlotAt, free: boolean): RoomLabel[] {
  const slot = at.item.slots![at.i];
  const title = `${roomShort(s, at.plan)} · ${slotCode(at.item, at.i)}`;
  if (slot.st === 'off') return [];
  if (slot.st === 'hold') return [{ title, line1: stateOfSlot(at.item, at.i), line2: '' }];
  const who = at.live[0];
  if (!who) return free ? [{ title, line1: 'ΕΛΕΥΘΕΡΟ', line2: '' }] : [];
  const doors = doorsOf(s, who, at.plan);
  return [{ title, line1: fullWho(s, who), line2: doors && 'ΦΟΡΙΑΜΟΣ ' + doors }];
}

function doorLabel(s: AppState, at: SlotAt, free: boolean): RoomLabel[] {
  const slot = at.item.slots![at.i];
  const title = `${roomShort(s, at.plan)} · ${slotCode(at.item, at.i)}`;
  if (slot.st === 'off') return [];
  if (slot.st === 'hold') return [{ title, line1: stateOfSlot(at.item, at.i), line2: '' }];
  if (!at.live.length) return free ? [{ title, line1: 'ΕΛΕΥΘΕΡΟΣ', line2: '' }] : [];
  const names = at.live.map((w) => shortWho(s, w));
  const first = Math.ceil(names.length / 2);
  return [{ title, line1: names.slice(0, first).join(' · '), line2: names.slice(first).join(' · ') }];
}

/** The labels of the ticked θάλαμοι: for each one its beds, then its φοριαμοί. Broken places get none. */
export function labelsOf(s: AppState, keys: readonly string[], pick: LabelPick): RoomLabel[] {
  return paperPlans(s, keys).flatMap((plan) => [
    ...(pick.beds ? bedSlots(s, plan).flatMap((at) => bedLabel(s, at, !!pick.free)) : []),
    ...(pick.lockers ? doorSlots(s, plan).flatMap((at) => doorLabel(s, at, !!pick.free)) : []),
  ]);
}
