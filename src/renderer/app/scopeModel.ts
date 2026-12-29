// The rules and words of the office switch: what a child office shows, which pages stay own, the words about an office.
//
// Purpose: pure functions and tables for `ScopeProvider`, `officeGuard`, `ScopeSwitch` and `ScopeBanner`: `scopeHide`
//   (the screens a child office hides), `pageScope`, `freshWord`, `switchLabel`, `officeLine`, `missingText`, `accusative`.
// Does NOT: call the api, read the clock or draw anything (the files above do).
// Owner layer: renderer/app. Why: the decisions must be testable without a render, and a new method of `Api` must not
//   pass the guard by accident: `GUARD` is a `Record<keyof Api, …>`, so a method with no decision does not compile.
// Covering test: test/levels-scope.test.ts.
import { dm } from '../../core/lib/dates';
import type { Settings } from '../../core/model/settings';
import type { ChildOffice, OrgFile } from '../../core/org';
import {
  ALONE,
  articleCap,
  freshness,
  isSub,
  mergeList,
  officeInTree,
  subOf,
  subRoot,
  tierOf,
  tierRow,
  withCopy,
} from '../../core/org';
import type { ISODate } from '../../shared/dates';
export { GUARD, READ_ONLY, guardAnswer, type GuardKind } from '../../shared/ipc/guard';
import { allName } from '../features/org-send';
import { HIDE_V2, SCOPE_HIDE, SCREEN_TABLE, hideNext } from '../shared/lib/shown';

/** The scope of the screens: the office itself. A child office is its id. */
export const OWN = 'own';
/** The scope that joins all offices below («Όλη η Μονάδα»). Not an office id: ids are made by `crypto.randomUUID`. */
export const ALL = 'all';

/** The screens that read the state in the renderer (numbers, not the paper). The others are hidden in a child scope. */
export const SCOPE_SCREENS: readonly string[] = ['home', 'strength', 'people', 'cadre', 'records', 'hkai', 'analyses'];

/** The pages that always belong to the OWN office: in every scope they stay in the menu and show and write its own data. */
export const OWN_PAGES: readonly string[] = [
  'exchange',
  'reports',
  'hd',
  'notes',
  'templates',
  'history',
  'guide',
  'diag',
];

/**
 * Whose data a screen shows while another office is chosen: `chosen` = the copy, `own` = the own office (the chosen scope
 * is kept for the next screen), `total` = «Σήμερα» of all offices, which reads the own store and keeps the total.
 */
export type PageScope = 'chosen' | 'own' | 'total';

export function pageScope(view: string, chosen: { office: unknown; all: unknown; root?: string }): PageScope {
  if (!chosen.office && !chosen.all) return 'chosen';
  if (OWN_PAGES.includes(view)) return 'own';
  return view === 'home' && chosen.all && !chosen.root ? 'total' : 'chosen';
}

/** The `settings.hide` the screens read in a child scope: every other screen, also the always-shown ones. Never saved. */
export const scopeHide = (own?: Pick<Settings, 'hide'>): string[] => [
  HIDE_V2,
  // what the own office closed («Λειτουργίες») stays closed here too; «Σήμερα» is the page this view opens on
  ...(own ? hideNext(own, 'home', false).filter((id) => id !== HIDE_V2) : []),
  ...SCREEN_TABLE.map((s) => s[0])
    .filter((v) => !SCOPE_SCREENS.includes(v) && !OWN_PAGES.includes(v))
    .map((v) => SCOPE_HIDE + v),
];

/** «2ος Λόχος» -> «2ο Λόχο» (the name after «τον»). */
export const accusative = (name: string): string => name.replace(/ος(?=\s|$)/g, 'ο');

/**
 * «τον 2ο Λόχο» for a company (as before), else «το γραφείο «1η Διμοιρία»» (L5.7, found by the test by use: «τον 1η Διμοιρία»):
 * the name is the user's own text, so its gender is not known; the words follow «γραφείο».
 */
const officeAcc = (office: ChildOffice): string =>
  tierOf(office) === 30 ? 'τον ' + accusative(office.name) : 'το γραφείο «' + office.name + '»';

/**
 * The one line under the top bar about ONE office below: its numbers are older than `remindDays`, or orders wait there.
 * Null = no line.
 */
export function officeLine(
  office: ChildOffice,
  waiting: number,
  today: ISODate,
  remindDays: number,
): { tone: 'warn' | 'info'; title: string } | null {
  const late = !!office.last && !freshness(office.last.at, today, remindDays).ok;
  const parts = [
    ...(late ? ['Τα στοιχεία αυτού του γραφείου είναι της ' + dm(office.last!.at.slice(0, 10)) + '.'] : []),
    ...(waiting > 0 ? [waitingOrders(waiting)] : []),
  ];
  return parts.length ? { tone: late ? 'warn' : 'info', title: parts.join(' · ') } : null;
}

/** «1 εντολή περιμένει» / «3 εντολές περιμένουν» (L3.5c); '' when none wait. */
export const waitingOrders = (n: number): string =>
  n <= 0 ? '' : n === 1 ? '1 εντολή περιμένει' : n + ' εντολές περιμένουν';

/** The notice when no package of the office came yet. */
export const missingText = (office: ChildOffice): string =>
  'Δεν έχει έρθει ακόμα πακέτο από ' + officeAcc(office) + '.';

/** The word at the right of an office in the switch: ✓ on time, ⚠ late, or that it never sent. */
export function freshWord(office: ChildOffice, today: ISODate, remindDays: number): string {
  if (!office.last) return 'Δεν έχει στείλει';
  return (freshness(office.last.at, today, remindDays).ok ? '✓ ' : '⚠ ') + dm(office.last.at.slice(0, 10));
}

/** «2ος Λόχος · όλο»: the row and the button of the scope that joins a child and the offices under it (L5.5). */
export const subLabel = (org: OrgFile, root: string): string =>
  (org.children.find((c) => c.id === root)?.name ?? '') + ' · όλο';

/** The id the switch marks as «Τώρα»: an office id, `sub:<id>`, `ALL` or null for the own office. */
export const shownScope = (office: ChildOffice | null, all: boolean, root?: string): string | null =>
  all ? (root ? subOf(root) : ALL) : (office?.id ?? null);

/** The button of the switch: «Η Μονάδα μόνη της» / «Ο Λόχος μόνος του» for the own office, else the name of the office shown. */
export function switchLabel(org: OrgFile, shown: ChildOffice | null, all = false, root?: string): string {
  if (all && root) return subLabel(org, root);
  if (all) return allName(org.self);
  if (shown) return shown.name;
  const row = tierRow(org.self);
  return articleCap(row.gender) + ' ' + row.noun + ALONE[row.gender];
}

/**
 * What a screen of «Όλη η Μονάδα» is: `today` = the collective page, `merged` = the screen reads the joined state,
 * `pick` = the screen shows one office at a time, so it asks which. The menu lists the same screens as a child office
 * (`SCOPE_SCREENS`); a screen reached any other way (Ctrl+K, a link) also asks.
 * Why listed + a panel (and not hidden): the person learns where to go, and no data of the wrong office is shown.
 */
export function allScreen(view: string): 'today' | 'merged' | 'pick' {
  if (view === 'home') return 'today';
  // «Αναλύσεις» asks the worker for the joined copies itself (scope `ALL`), so it is a normal screen here
  return view === 'people' || view === 'cadre' || view === 'records' || view === 'analyses' ? 'merged' : 'pick';
}

/**
 * `allScreen` when the joined view has more than `MAX_MERGE` copies (L5.5): the joined state is not made, so the three
 * screens that read it ask for one office. «Αναλύσεις» asks the worker and stays as it is.
 */
export function allScreenFor(view: string, tooMany: boolean): 'today' | 'merged' | 'pick' {
  return tooMany && (view === 'people' || view === 'cadre' || view === 'records') ? 'pick' : allScreen(view);
}

/**
 * L5.5: the office an order can go to: a direct child only. An office two or more steps down (`OrgFile.below`) is read only,
 * so its store has no order target.
 */
export const orderTargetOf = (
  org: OrgFile | null,
  office: ChildOffice | null,
): { id: string; name: string } | undefined =>
  org && office && org.children.some((c) => c.id === office.id) ? { id: office.id, name: office.name } : undefined;

/** The row of the own office in the list. */
export const ownRowLabel = (org: OrgFile): string => (org.self.name || tierRow(org.self).self) + ' (εδώ)';

/** The switch is drawn only for an office that has offices below it. */
export const hasChildren = (org: OrgFile | null): boolean => !!org && org.children.length > 0;

/** What a scope id asks for (L5.5): one office (a child or a below office), or the joined offices (`joined`, with `root` for `sub:`). */
export interface ScopePlan {
  office?: ChildOffice;
  root?: string;
  joined: ChildOffice[];
  /** L6.3: offices with no app whose numbers came from an Excel form (no copy, but a row in «Όλη η Μονάδα»). */
  numbers?: ChildOffice[];
}

// L6.3: an office with no app that sent numbers (found by use: a unit with only such offices could not open «Όλη η Μονάδα»)
const numbersOf = (list: ChildOffice[]): ChildOffice[] => list.filter((o) => o.noApp && o.last);

/** What the copies are made of: the offices below, the time of each last package and the day. A new mark = read again. */
export const scopeMark = (org: OrgFile | null, today: ISODate): string =>
  org ? [...org.children, ...(org.below ?? [])].map((o) => o.id + ':' + (o.last?.at ?? '')).join('|') + '@' + today : '';

/** True when the plan has something to show: its office, or an office of the joined view. */
export const planShows = (plan: ScopePlan): boolean => !!(plan.office || plan.joined.length || plan.numbers?.length);

/** Turns a scope id into the office or the list of copies it shows. An unknown id gives neither. */
export function scopePlan(org: OrgFile | null, id: string | null): ScopePlan {
  if (!org || !id || id === OWN) return { joined: [] };
  if (id === ALL) return { joined: withCopy(mergeList(org)), numbers: numbersOf(mergeList(org)) };
  if (isSub(id))
    return {
      root: subRoot(id),
      joined: withCopy(mergeList(org, subRoot(id))),
      numbers: numbersOf(mergeList(org, subRoot(id))),
    };
  const office = officeInTree(org, id);
  return office ? { office, joined: [] } : { joined: [] };
}
