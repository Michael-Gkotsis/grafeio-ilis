// The rules and words of the office switch: what a child office shows, the banner words.
//
// Purpose: pure functions and tables for `ScopeProvider`, `officeGuard`, `ScopeSwitch` and `ScopeBanner`: `scopeHide`
//   (the screens a child office hides), `freshWord`, `switchLabel`, `bannerText`, `missingText`, `accusative`.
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
  belowForms,
  freshness,
  isSub,
  mergeList,
  officeInTree,
  subOf,
  subRoot,
  tierOf,
  tierRow,
  withCopy,
  type TierIn,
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

/** The `settings.hide` the screens read in a child scope: every other screen, also the always-shown ones. Never saved. */
export const scopeHide = (own?: Pick<Settings, 'hide'>): string[] => [
  HIDE_V2,
  // what the own office closed («Λειτουργίες») stays closed here too; «Σήμερα» is the page this view opens on
  ...(own ? hideNext(own, 'home', false).filter((id) => id !== HIDE_V2) : []),
  ...SCREEN_TABLE.map((s) => s[0])
    .filter((v) => !SCOPE_SCREENS.includes(v))
    .map((v) => SCOPE_HIDE + v),
];

/** «2ος Λόχος» -> «2ο Λόχο» (the name after «τον»). */
export const accusative = (name: string): string => name.replace(/ος(?=\s|$)/g, 'ο');

const hm = (at: string) => at.slice(11, 16);

/**
 * «τον 2ο Λόχο» for a company (as before), else «το γραφείο «1η Διμοιρία»» (L5.7, found by the test by use: «τον 1η Διμοιρία»):
 * the name is the user's own text, so its gender is not known; the words follow «γραφείο».
 */
const officeAcc = (office: ChildOffice): string =>
  tierOf(office) === 30 ? 'τον ' + accusative(office.name) : 'το γραφείο «' + office.name + '»';

/** The banner under the top bar. `last` = the time of the newest package of the office. */
export function bannerText(office: ChildOffice): string {
  const when = office.last ? ' με στοιχεία της ' + dm(office.last.at.slice(0, 10)) + ' ' + hm(office.last.at) : '';
  return 'Βλέπεις ' + officeAcc(office) + when + '. Ό,τι βλέπεις εδώ δεν αλλάζει.';
}

/** The banner of the view of ONE office (L3.5c): the same first words, then where a change goes. */
export const orderBannerText = (office: ChildOffice): string =>
  bannerText(office).replace('Ό,τι βλέπεις εδώ δεν αλλάζει.', 'Ό,τι αλλάζεις πηγαίνει εκεί ως εντολή.');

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
 * The banner of «Όλη η Μονάδα»; `n` = offices with a copy; `self` = the own office (or its level). `deeper` (L5.7) = how many of
 * the `n` are not direct children (offices two or more steps down): then the line names them apart and speaks of «γραφείο»,
 * because they are not of the level of the children. With none the words are as before.
 */
export const allBannerText = (n: number, self: TierIn, deeper = 0): string => {
  const kinds = belowForms(self) ?? tierRow(self).lower;
  const near = n - deeper;
  if (deeper > 0) {
    return (
      'Βλέπεις ' +
      tierRow(self).allAcc +
      ' (' +
      near +
      ' ' +
      (near === 1 ? kinds.one : kinds.many) +
      ' και ' +
      deeper +
      (deeper === 1 ? ' γραφείο' : ' γραφεία') +
      ' πιο κάτω). Τα στοιχεία κάθε γραφείου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.'
    );
  }
  return (
    'Βλέπεις ' +
    tierRow(self).allAcc +
    ' (' +
    n +
    ' ' +
    (n === 1 ? kinds.one : kinds.many) +
    '). Τα στοιχεία κάθε ' +
    kinds.gen +
    ' είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.'
  );
};

/** L5.5: the banner of «<child> · όλο»; `n` = offices with a copy in it (the child included). */
export function subBannerText(org: OrgFile, root: string, n: number): string {
  const child = org.children.find((c) => c.id === root);
  const under = Math.max(0, n - 1);
  // the name is the user's own text («501 Τάγμα» of a Μονάδα): the words follow «γραφείο», never the gender of the level
  return (
    'Βλέπεις το γραφείο «' +
    (child?.name ?? '') +
    '» μαζί με τα γραφεία κάτω από αυτό (' +
    under +
    (under === 1 ? ' γραφείο' : ' γραφεία') +
    '). Τα στοιχεία κάθε γραφείου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.'
  );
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
