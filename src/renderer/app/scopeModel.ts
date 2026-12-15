// The rules and words of the office switch: what a child office shows, the banner words.
//
// Purpose: pure functions and tables for `ScopeProvider`, `officeGuard`, `ScopeSwitch` and `ScopeBanner`: `scopeHide`
//   (the screens a child office hides), `freshWord`, `switchLabel`, `bannerText`, `missingText`, `accusative`.
// Does NOT: call the api, read the clock or draw anything (the files above do).
// Owner layer: renderer/app. Why: the decisions must be testable without a render, and a new method of `Api` must not
//   pass the guard by accident: `GUARD` is a `Record<keyof Api, …>`, so a method with no decision does not compile.
// Covering test: test/levels-scope.test.ts.
import { dm } from '../../core/lib/dates';
import type { ChildOffice, OrgFile } from '../../core/org';
import { freshness } from '../../core/org';
import type { ISODate } from '../../shared/dates';
export { GUARD, READ_ONLY, guardAnswer, type GuardKind } from '../../shared/ipc/guard';
import { allName } from '../features/org-send';
import { HIDE_V2, SCOPE_HIDE, SCREEN_TABLE } from '../shared/lib/shown';

/** The scope of the screens: the office itself. A child office is its id. */
export const OWN = 'own';
/** The scope that joins all offices below («Όλη η Μονάδα»). Not an office id: ids are made by `crypto.randomUUID`. */
export const ALL = 'all';

/** The screens that read the state in the renderer (numbers, not the paper). The others are hidden in a child scope. */
export const SCOPE_SCREENS: readonly string[] = ['home', 'strength', 'people', 'cadre', 'records', 'hkai', 'analyses'];

/** The `settings.hide` the screens read in a child scope: every other screen, also the always-shown ones. Never saved. */
export const scopeHide = (): string[] => [
  HIDE_V2,
  ...SCREEN_TABLE.map((s) => s[0])
    .filter((v) => !SCOPE_SCREENS.includes(v))
    .map((v) => SCOPE_HIDE + v),
];

/** «2ος Λόχος» -> «2ο Λόχο» (the name after «τον»). */
export const accusative = (name: string): string => name.replace(/ος(?=\s|$)/g, 'ο');

const hm = (at: string) => at.slice(11, 16);

/** The banner under the top bar. `last` = the time of the newest package of the office. */
export function bannerText(office: ChildOffice): string {
  const when = office.last ? ' με στοιχεία της ' + dm(office.last.at.slice(0, 10)) + ' ' + hm(office.last.at) : '';
  return 'Βλέπεις τον ' + accusative(office.name) + when + '. Ό,τι βλέπεις εδώ δεν αλλάζει.';
}

/** The notice when no package of the office came yet. */
export const missingText = (office: ChildOffice): string =>
  'Δεν έχει έρθει ακόμα πακέτο από τον ' + accusative(office.name) + '.';

/** The word at the right of an office in the switch: ✓ on time, ⚠ late, or that it never sent. */
export function freshWord(office: ChildOffice, today: ISODate, remindDays: number): string {
  if (!office.last) return 'Δεν έχει στείλει';
  return (freshness(office.last.at, today, remindDays).ok ? '✓ ' : '⚠ ') + dm(office.last.at.slice(0, 10));
}

const SELF_WORD = { company: 'Ο λόχος', unit: 'Η Μονάδα', brigade: 'Η Ταξιαρχία' } as const;

/** The button of the switch: «Η Μονάδα μόνη της» for the own office, else the name of the office shown. */
export const switchLabel = (org: OrgFile, shown: ChildOffice | null, all = false): string =>
  all ? allName(org.self.level) : shown ? shown.name : SELF_WORD[org.self.level] + ' μόνη της';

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

/** The banner of «Όλη η Μονάδα»; `n` = offices with a copy; `level` = the own office. */
export const allBannerText = (n: number, level: OrgFile['self']['level']): string =>
  'Βλέπεις ' +
  (level === 'brigade' ? 'όλη την Ταξιαρχία' : 'όλη τη Μονάδα') +
  ' (' +
  n +
  (level === 'brigade' ? (n === 1 ? ' μονάδα' : ' μονάδες') : n === 1 ? ' λόχος' : ' λόχοι') +
  '). Τα στοιχεία κάθε ' +
  (level === 'brigade' ? 'μονάδας' : 'λόχου') +
  ' είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.';

/** The row of the own office in the list. */
export const ownRowLabel = (org: OrgFile): string => (org.self.name || SELF_WORD[org.self.level]) + ' (εδώ)';

/** The switch is drawn only for an office that has offices below it. */
export const hasChildren = (org: OrgFile | null): boolean => !!org && org.children.length > 0;
/**
 * The state the screens read in a scope that is not the own office: the copy of a child office as it is; for «Όλη η Μονάδα»
 * the joined copies with the OWN kept analyses (the joined state has none), so «Αναλύσεις» and its «Πίνακας ελέγχου» (L25.6)
 * run the higher office's analyses on the joined data.
 * @see test/levels-all.test.ts
 */
export const shownCopy = <S extends { analyses?: unknown }>(copy: S, all: boolean, own: S): S =>
  all ? { ...copy, analyses: own.analyses } : copy;
