// The page «Στήσιμο» of the ΗΚΑΙ: its tabs and the words of the tab «Καταστάσεις».
// Purpose: `HK_SET_TABS`, `setTabOf` (the route parameter `hkset` → a tab), `setTitle`, and the pure texts of the table of
//   states: the line of the states of a column, the count, and the warning for a state that counts in no column.
// Does NOT: read the state or save anything (useStatesToday.ts, useStatesEdit.ts) or count (core/hkai/hkStates.ts).
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12, mockup C12, Q19): the settings of the ΗΚΑΙ are one page.
// Covering test: test/pc6a-setup-page.test.ts.
import type { AwayNoCol, HkFeed } from '../../../../core/hkai/hkStates';
import { HK } from '../../../../shared/unit';
import { shortName } from '../../../../shared/domain';

/** The tabs of the page, [route value of `hkset`, label]; the first one is the default. */
export const HK_SET_TABS: [string, string][] = [
  ['st', 'Καταστάσεις'],
  ['cols', 'Στήλες'],
  ['rows', 'Γραμμές'],
  ['front', 'Μπροστά σελίδα'],
  ['back', 'Πίσω σελίδα'],
];

/** The tab a route value opens: `'1'`, a missing or an unknown value = the first tab. */
export const setTabOf = (v: unknown): string => HK_SET_TABS.find(([k]) => k === v)?.[0] ?? HK_SET_TABS[0][0];

/** «ΗΚΑΙ › Στήσιμο» (ΗΚΑΛ in a Λόχος, ΗΚΑΠ in a Πυροβολαρχία). */
export const setTitle = (): string => HK() + ' › Στήσιμο';

/** Most names of states in one line of the table. */
const LINE_MAX = 3;

/** The states of a column as one line: names, then «και N ακόμα»; «Κανένα» when nothing feeds it. */
export function feedsLine(feeds: HkFeed[]): string {
  if (!feeds.length) return 'Κανένα (μόνο με το χέρι)';
  const names = [...new Set(feeds.map((f) => f.name))];
  return (
    names.slice(0, LINE_MAX).join(' · ') +
    (names.length > LINE_MAX ? ' · και ' + (names.length - LINE_MAX) + ' ακόμα' : '')
  );
}

/** «άτομο» / «άτομα». */
export const peopleWord = (n: number): string => (n === 1 ? 'άτομο' : 'άτομα');

/** The count of a row for the table: «…» until the numbers are made after the first paint. */
export const countText = (n: number | undefined): string => (n === undefined ? '…' : String(n));

/** The group of a column, in words. */
export const grpWord = (grp: 'kol' | 'abs'): string => (grp === 'abs' ? 'Απόντες' : 'Κωλυόμενοι');

/** The one sentence of the warning for a state that makes people absent in the app and counts in no column. */
export function awayWarning(a: AwayNoCol): string {
  const what =
    a.feed.kind === 'move' ? 'Ο λόγος κίνησης «' + a.feed.name + '»' : 'Το είδος άδειας «' + a.feed.name + '»';
  const names =
    a.people
      .slice(0, 5)
      .map((p) => shortName(p))
      .join(', ') + (a.people.length > 5 ? ' και ' + (a.people.length - 5) + ' ακόμα' : '');
  return (
    what +
    ' (δικό σου) δεν μετρά σε καμία κατάσταση της ' +
    HK() +
    '. Σήμερα το έχει ' +
    a.people.length +
    ' ' +
    peopleWord(a.people.length) +
    ': ' +
    names +
    '.'
  );
}
