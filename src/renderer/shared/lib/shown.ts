// Which screens and tabs are shown («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: the table of screens and tabs that can be hidden, and the rules every menu, tab bar, the «Σήμερα» page and
//   Ctrl+K read: `isShown`, `shownTabs`, `pickTab`, `firstShown`, `lastTab`, `hideNext`, `hiddenNow`, `settingShown`.
// Does NOT: change data or files. Only the view hides; the data and every Excel/Word output stay as they are. Main never
//   reads `settings.hide`.
// Owner layer: renderer/shared/lib (app, pages and widgets read it).
// Why: ported from main #421 (@decision Michael 27/11). `settings.hide` keeps what is HIDDEN: what is missing shows,
//   unknown ids are ignored. The rewrite has other screens than main («Καταστάσεις» holds Ιατρικά, Ποινές, Άδειες,
//   Αιτήσεις; «Ημερήσια Διαταγή» is its own screen; ΗΚΑΙ has no tabs), so a list saved by main is read through
//   `fromMain` once and saved again with the marker `V2` (frozen contract: old data keeps working, rule 3).
// Covering test: test/shown.test.ts.
import type { Settings } from '../../../core/model/settings';

type Hide = Pick<Settings, 'hide'>;
/** [tab id, name, always shown]. The ids are the values the screens already use for their tabs. */
type TabRow = [string, string, boolean?];
/** [screen id, name, always shown, tabs]. */
export type ScreenRow = [string, string, boolean, TabRow[]];

/** First element of a list saved by the rewrite. A list without it was saved by main #421 (other screen ids). */
export const HIDE_V2 = '@2';
/** Prefix of an id that hides a screen for the office switch only: it also hides the always-shown screens. */
export const SCOPE_HIDE = '!';

/** Every screen that can be hidden, with its tabs, in the order of «Ρυθμίσεις › Λειτουργίες». */
// biome-ignore format: one screen per line reads as the table on the settings page
export const SCREEN_TABLE: ScreenRow[] = [
  ['home', 'Σήμερα', false, []],
  ['people', 'Στρατιώτες', false, [['list', 'Λίστα'], ['imer', 'Ημερολόγιο κωλυομένων'], ['cal', 'Ημερολόγιο μήνα']]],
  ['cadre', 'Στελέχη', false, [['list', 'Λίστα'], ['plan', 'Πρόγραμμα αδειών'], ['duty', 'Υπηρεσίες στελεχών'], ['measures', 'Ευεργετικά Μέτρα']]],
  ['guard', 'Υπηρεσίες', false, [['posts', 'Θέσεις'], ['check', 'Έλεγχος υπηρεσιών'], ['who', 'Ποιος κάνει τι'], ['skips', 'Εξαιρέσεις'], ['sistat', 'Σ.Ι. και καταστάσεις'], ['setup', 'Ρύθμιση']]],
  ['outs', 'Εξοδούχοι', false, []],
  ['strength', 'Δύναμη', false, []],
  ['hkai', 'ΗΚΑΙ', false, []],
  ['records', 'Καταστάσεις', false, [['med', 'Ιατρικά'], ['pun', 'Ποινές'], ['leave', 'Άδειες'], ['req', 'Αιτήσεις'], ['kin', 'Κινήσεις']]],
  ['reports', 'Έντυπα', false, []],
  ['analyses', 'Αναλύσεις', false, []],
  ['ends', 'Λήξεις', false, []],
  ['hd', 'Ημερήσια Διαταγή', false, []],
  ['weapons', 'Οπλισμός', false, [['weapons', 'Όπλα ανά άτομο'], ['moves', 'Κινήσεις'], ['mitroo', 'Μητρώο όπλων'], ['yliko', 'Υλικό']]],
  ['vehicles', 'Οχήματα', false, []],
  ['notes', 'Σημειώσεις', false, []],
  ['exchange', 'Ανταλλαγή', false, []],
  ['templates', 'Ρυθμίσεις', true, []],
  ['guide', 'Οδηγός', false, []],
  ['history', 'Ιστορικό', false, []],
  ['diag', 'Διάγνωση', false, []],
];
const SCREEN = new Map(SCREEN_TABLE.map((s) => [s[0], s]));
const lockedTab = (view: string, tab: string) => !!SCREEN.get(view)?.[3].find((t) => t[0] === tab)?.[2];
/** A known id that may be hidden: a screen that is not always shown, or such a tab. */
const canHide = (id: string): boolean => {
  const [v, t] = id.split('.');
  const s = SCREEN.get(v);
  if (!s) return false;
  return t === undefined ? !s[2] : !!s[3].find((x) => x[0] === t) && !lockedTab(v, t);
};

// main #421 ids that mean something else here (main: «ΗΚΑΙ» had the tabs Ποινές, Άδειες, Αιτήσεις, Ημερήσια
// Διαταγή, and «Ιατρικά» was a screen)
const MAIN_IDS: Record<string, string[]> = {
  records: ['records.med'],
  hkai: ['hkai', 'records.pun', 'records.leave', 'records.req', 'hd'],
  'hkai.hkai': ['hkai'],
  'hkai.pun': ['records.pun'],
  'hkai.leave': ['records.leave'],
  'hkai.req': ['records.req'],
  'hkai.hd': ['hd'],
};
const REC_TABS = ['records.med', 'records.pun', 'records.leave', 'records.req'];

/**
 * A list saved by main #421, in the ids of this app. When all four tabs of «Καταστάσεις» end up hidden, the screen is
 * hidden instead (a screen keeps at least one tab), so that it opens with all of them again.
 * @see test/shown.test.ts
 */
export function fromMain(list: string[]): string[] {
  const out = new Set(list.flatMap((id) => MAIN_IDS[id] ?? [id]));
  if (REC_TABS.every((t) => out.has(t))) {
    for (const t of REC_TABS) out.delete(t);
    out.add('records');
  }
  return [...out];
}

const hideCache = new WeakMap<string[], Set<string>>();
/** The hidden ids, in the ids of this app (a list of main is read through `fromMain`); a non-list is empty. */
function hideSet(st: Hide): Set<string> {
  const h = st.hide;
  if (!Array.isArray(h)) return new Set();
  let s = hideCache.get(h);
  if (!s) {
    s = new Set(h[0] === HIDE_V2 ? h.slice(1) : fromMain(h));
    hideCache.set(h, s);
  }
  return s;
}

const ownCache = new WeakMap<string[], string[]>();
/** The list without the marks of the office switch (`!view`), in the ids of this app. */
function ownHide(st: Hide): string[] {
  if (!Array.isArray(st.hide)) return [];
  let own = ownCache.get(st.hide);
  if (!own) {
    own = [HIDE_V2, ...[...hideSet(st)].filter((id) => !id.startsWith(SCOPE_HIDE))];
    ownCache.set(st.hide, own);
  }
  return own;
}

/**
 * The screen (and, when given, its tab) is shown. Unknown ids show; the always-shown ones never hide.
 * @see test/shown.test.ts
 */
export function isShown(st: Hide, view: string, tab?: string): boolean {
  const s = SCREEN.get(view);
  if (!s) return true;
  const h = hideSet(st);
  // `!view` = hidden by the office switch (app/scopeModel.ts), also for the always-shown screens; never saved
  if (h.has(SCOPE_HIDE + view)) return false;
  if (!s[2] && h.has(view)) return false;
  return tab === undefined || lockedTab(view, tab) || !h.has(view + '.' + tab);
}

/** As {@link isShown}, for what a page SAYS and not where it leads: the office switch closes screens, not functions. */
export const isOpen = (st: Hide, view: string, tab?: string): boolean =>
  !SCREEN.has(view) || isShown({ hide: ownHide(st) }, view, tab);

/** The tabs that stay (values not in the table, e.g. «Excel» on the phone, stay). */
export function shownTabs<T extends { value: string }>(st: Hide, view: string, items: T[]): T[] {
  return items.filter((it) => isShown(st, view, it.value));
}

/** The tab that opens: the one asked for when it is shown, else the first one that is shown. */
export function pickTab(st: Hide, view: string, tab: string): string {
  if (isShown(st, view, tab)) return tab;
  return SCREEN.get(view)?.[3].find((t) => isShown(st, view, t[0]))?.[0] ?? tab;
}

/** The first shown screen in menu order (the start screen when «Σήμερα» is hidden). */
export const firstShown = <V extends string>(st: Hide, order: readonly V[]): V =>
  order.find((v) => isShown(st, v)) ?? ('templates' as V); // Ρυθμίσεις never hides, so the switches can open again

/** The last shown tab of a screen: hiding it hides the whole screen instead ({@link hideNext}). */
export function lastTab(st: Hide, view: string, tab: string): boolean {
  const l = SCREEN.get(view)?.[3] || [];
  return isShown(st, view, tab) && l.filter((t) => isShown(st, view, t[0])).length <= 1;
}

/**
 * The new `settings.hide` after one change: only known ids that may hide, no doubles, with the marker {@link HIDE_V2}.
 * @param id - `weapons` or `guard.who`
 */
export function hideNext(st: Hide, id: string, hidden: boolean): string[] {
  const h = new Set(hideSet(st));
  if (canHide(id)) {
    if (hidden) h.add(id);
    else h.delete(id);
    // a screen keeps at least one tab: when the last shown tab goes, the screen is hidden instead (like `fromMain`)
    const [v, t] = id.split('.');
    const tabs = SCREEN.get(v)?.[3] ?? [];
    if (hidden && t !== undefined && tabs.length && tabs.every(([x]) => h.has(v + '.' + x))) {
      for (const [x] of tabs) h.delete(v + '.' + x);
      h.add(v);
    }
  }
  const ids = [...h].filter(canHide);
  return ids.length ? [HIDE_V2, ...ids] : [];
}

/** What is closed now: a whole screen, or else its tabs one by one. */
export function hiddenNow(st: Hide, name: (v: string) => string = (v) => SCREEN.get(v)![1]): string[] {
  return SCREEN_TABLE.flatMap(([v, , , tabs]) =>
    !isShown(st, v) ? [name(v)] : tabs.filter(([t]) => !isShown(st, v, t)).map(([, l]) => name(v) + ' › ' + l),
  );
}

/**
 * Settings sections that serve only a hidden part hide with it.
 * @param key - section key of «Ρυθμίσεις» (`assets`, `cadreDuty`; the others always show)
 */
export const settingShown = (st: Hide, key: string): boolean =>
  key === 'assets'
    ? isShown(st, 'weapons') && (isShown(st, 'weapons', 'mitroo') || isShown(st, 'weapons', 'yliko'))
    : key === 'cadreDuty'
      ? isShown(st, 'cadre', 'duty')
      : true;
