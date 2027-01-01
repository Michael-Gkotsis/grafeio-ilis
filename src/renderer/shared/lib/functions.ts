// Which function of the app a thing belongs to, and whether it shows («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `fnShown` (a function, for one side of the unit), `sideShown` / `sidesOf` (soldiers, cadre), `statusFn` /
//   `cadreAbsFn` (the status page of a record), the five set-ups (`SETUPS`, `setupHide`, `setupOf`), `fnNext` (the new
//   `settings.hide` after one switch) and `closesWith` (what the question of «Στρατιώτες» lists).
// Does NOT: change the stored format or the rules of shown.ts, change data, or change an Excel or Word output.
// Owner layer: renderer/shared/lib, next to shown.ts. Why: every item of the app belongs to one function, and no page
//   decides by itself what a closed function takes away (@decision Michael 23/12, «κλειστές λειτουργίες»).
// Covering test: test/closed-functions.test.ts, test/closed-today.test.ts.
import { cadrePageOf } from '../../../core/cadre/cadrePage';
import type { Settings } from '../../../core/model/settings';
import { TYPES, type Status } from '../../../core/model/status';
import type { UserLists } from '../../../core/model/lists';
import { medRecord } from '../../../core/people/kinds';
import { HIDE_V2, SCREEN_TABLE, hideNext, isOpen, isShown, pickTab } from './shown';

type Hide = Pick<Settings, 'hide'>;
/** `p` = the soldiers (προσωπικό), `c` = the cadre. */
export type Side = 'p' | 'c';
/** The sides a page with both kinds of people shows. */
export type Sides = 'all' | Side;
/** A function: a screen of shown.ts (`outs`) or one of its tabs (`records.med`). */
export type Fn = string;

/** Screens that show soldiers and cadre together: there the side of a thing must be open too. */
const MIXED: readonly string[] = ['home', 'rooms', 'strength', 'records', 'ends', 'notes', 'reports', 'analyses'];
const SIDE_SCREEN: Record<Side, string> = { p: 'people', c: 'cadre' };

/** The soldiers or the cadre show on the mixed screens. With both closed there is no side limit, so both do. */
export function sideShown(st: Hide, side: Side): boolean {
  const other = side === 'p' ? 'c' : 'p';
  return isOpen(st, SIDE_SCREEN[side]) || !isOpen(st, SIDE_SCREEN[other]);
}

/** Which side the mixed screens show. */
export function sidesOf(st: Hide): Sides {
  if (!sideShown(st, 'p')) return 'c';
  return sideShown(st, 'c') ? 'all' : 'p';
}

/**
 * The function shows. A thing of one side on a mixed screen needs that side too; on another screen only its function.
 * In the view of another office it answers for the functions of the own office; a link or a button also asks `isShown`,
 * because that view has fewer screens.
 * @param fn - `outs`, `records.med`, `guard.posts`…
 * @param side - whose thing it is; missing = nobody's (a note with no person)
 * @see test/closed-functions.test.ts
 */
export function fnShown(st: Hide, fn: Fn, side?: Side): boolean {
  const [view, tab] = fn.split('.') as [string, string?];
  if (!isOpen(st, view, tab)) return false;
  return !side || !MIXED.includes(view) || sideShown(st, side);
}

/** A tab leads somewhere: shown, and for «Αιτήσεις» the soldiers are open (the cadre have no requests). */
export const tabShown = (st: Hide, view: string, tab: string): boolean =>
  isShown(st, view, tab) && (view + '.' + tab !== 'records.req' || sideShown(st, 'p'));

/** A screen leads somewhere: shown, and one of its status pages is, for «Καταστάσεις». */
export const screenShown = (st: Hide, view: string): boolean =>
  isShown(st, view) && (view !== 'records' || STATUS_FNS.some((f) => tabShown(st, view, f.split('.')[1])));

/** The tab that opens: the one asked for when it leads somewhere, else the first one that does. */
export function pickShownTab(st: Hide, view: string, tab: string): string {
  if (tabShown(st, view, tab)) return tab;
  const tabs = SCREEN_TABLE.find(([v]) => v === view)?.[3] ?? [];
  return tabs.find(([t]) => tabShown(st, view, t))?.[0] ?? pickTab(st, view, tab);
}

/** The function a status of a soldier belongs to: its status page, Εξοδούχοι for an exit, Δύναμη for «κωλυόμενος». */
export function statusFn(s: Pick<Status, 'type' | 'kind'>, lists?: UserLists): Fn {
  if (medRecord(s, lists)) return 'records.med';
  const cat = TYPES[s.type].cat;
  if (cat === 'out') return 'outs';
  if (cat === 'pun') return 'records.pun';
  if (cat === 'abs') return 'records.leave';
  if (s.type === 'APS') return 'records.kin';
  return cat === 'kol' ? 'strength' : 'records.med';
}

/** The status page of an absence of a cadre member, by the ΗΚΑΙ column of its kind. */
export const cadreAbsFn = (col: string | undefined): Fn => 'records.' + cadrePageOf(col);

/** The five status pages are rows of their own on «Λειτουργίες». */
export const STATUS_FNS: readonly Fn[] = ['med', 'pun', 'leave', 'req', 'kin'].map((t) => 'records.' + t);

/** A ready set-up: the functions that stay open. A screen with no tab listed opens whole. */
export interface Setup {
  id: 'all' | 'cadre' | 'people' | 'guard' | 'weapons';
  label: string;
  open: readonly Fn[];
}

const HELP: readonly Fn[] = ['guide', 'history', 'diag'];
const EVERY: readonly Fn[] = SCREEN_TABLE.filter(([, , always]) => !always).map(([v]) => v);
const CADRE_OPEN: readonly Fn[] = [
  ...['home', 'cadre', 'rooms', 'strength', 'records.med', 'records.pun', 'records.leave', 'records.kin'],
  ...['ends', 'reports', 'analyses', 'notes', ...HELP],
];

/** «Η εφαρμογή είναι για». The always-shown screens (Ρυθμίσεις) are open in every set-up. */
export const SETUPS: readonly Setup[] = [
  { id: 'all', label: 'Όλα', open: EVERY },
  { id: 'cadre', label: 'Στελέχη', open: CADRE_OPEN },
  { id: 'people', label: 'Στρατιώτες', open: EVERY.filter((v) => v !== 'cadre') },
  {
    id: 'guard',
    label: 'Υπηρεσίες',
    open: ['home', 'people.list', 'guard', 'records.med', 'records.leave', 'notes', ...HELP],
  },
  { id: 'weapons', label: 'Οπλισμό', open: ['home', 'people.list', 'weapons', 'notes', ...HELP] },
];

/** The `settings.hide` of one screen in a set-up. */
function hiddenOf(view: string, tabs: readonly (readonly [string, string, boolean?])[], open: readonly Fn[]): string[] {
  if (open.includes(view)) return [];
  if (!open.some((f) => f.startsWith(view + '.'))) return [view];
  return tabs.filter(([t, , locked]) => !locked && !open.includes(view + '.' + t)).map(([t]) => view + '.' + t);
}

/** The `settings.hide` list of a set-up, in the stored form (`[]` for «Όλα»). */
export function setupHide(id: Setup['id']): string[] {
  const open = SETUPS.find((s) => s.id === id)?.open ?? EVERY;
  const ids = SCREEN_TABLE.flatMap(([v, , always, tabs]) => (always ? [] : hiddenOf(v, tabs, open)));
  return ids.length ? [HIDE_V2, ...ids] : [];
}

/** What shows, as one text: equal for two lists that hide the same things. */
const shownKey = (st: Hide): string =>
  SCREEN_TABLE.map(([v, , , tabs]) =>
    isShown(st, v) ? tabs.map(([t]) => (isShown(st, v, t) ? '1' : '0')).join('') + '+' : '-',
  ).join('|');

/** The set-up that equals what shows now, or null. */
export function setupOf(st: Hide): Setup['id'] | null {
  const now = shownKey(st);
  return SETUPS.find((s) => shownKey({ hide: setupHide(s.id) }) === now)?.id ?? null;
}

/**
 * The new `settings.hide` after one switch. As `hideNext`, plus: a status page opens again also when all five are closed
 * (they are stored as the screen `records`).
 */
export function fnNext(st: Hide, fn: Fn, hidden: boolean): string[] {
  if (!hidden && STATUS_FNS.includes(fn) && !isShown(st, 'records')) {
    const rest = STATUS_FNS.filter((f) => f !== fn);
    const others = hideNext(st, 'records', false).filter((x) => x !== HIDE_V2 && !x.startsWith('records'));
    return [HIDE_V2, ...others, ...rest];
  }
  return hideNext(st, fn, hidden);
}

/** Several switches in one list, for one command. */
export const fnsNext = (st: Hide, fns: readonly Fn[], hidden: boolean): string[] =>
  fns.reduce<string[]>((hide, fn) => fnNext({ hide }, fn, hidden), fnNext(st, '', false));

/** The question when the user closes «Στρατιώτες». */
export interface CloseAsk {
  /** Mixed functions that are open: the soldiers leave them. */
  from: Fn[];
  /** Functions with soldiers only: ticked at the start. */
  ticked: Fn[];
  /** Functions that serve both or work by themselves: not ticked. */
  unticked: Fn[];
}

const FROM: readonly Fn[] = [
  ...['home', 'rooms', 'strength', 'records.med', 'records.pun', 'records.leave', 'records.kin'],
  ...['ends', 'reports', 'analyses'],
];
const ONLY_SOLDIERS: readonly Fn[] = ['guard', 'outs', 'records.req'];
const BOTH: readonly Fn[] = ['weapons', 'hkai', 'hd'];

/**
 * What to ask before «Στρατιώτες» closes; only functions that are open now. Null = nothing to ask (also with «Στελέχη»
 * closed: then no page is limited to a side).
 */
export function closesWith(st: Hide, fn: Fn): CloseAsk | null {
  if (fn !== 'people' || !isShown(st, 'people') || !isShown(st, 'cadre')) return null;
  const open = (l: readonly Fn[]) => l.filter((f) => fnShown(st, f));
  const ask = { from: open(FROM), ticked: open(ONLY_SOLDIERS), unticked: open(BOTH) };
  return ask.ticked.length || ask.unticked.length ? ask : null;
}
