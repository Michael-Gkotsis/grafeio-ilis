// Route registry: which screens exist, their menu name and icon, and the order of every menu.
// Purpose: one typed table `ScreenId -> { id, name, icon, component }` plus the menu lists the shell and the shortcuts
//   (Alt+1 … Alt+9, Alt+0) read.
// Does NOT: render anything, keep route state (useRouter.ts does) or know about params (screenId.ts).
// Owner layer: renderer/app (architecture). Why: this table replaces `SCREENS: Record<string, [string, any, any]>`;
//   a wrong id in a menu list or a missing screen now fails `tsc`.
// Covering test: test/ux-names.test.ts (menu names), test/screens-main.test.ts, test/guide.test.ts (screen list).
import type { ComponentType, ReactNode } from 'react';
import { FORM_PARAM } from '../../shared/repPage';
import { HK } from '../../shared/unit';
import { Icon } from '../ui';
import { TodayScreen } from '../pages/today';
import { StrengthScreen } from '../pages/strength';
import { HkaiScreen } from '../pages/hkai';
import { HistoryScreen } from '../pages/history';
import { HdTab } from '../widgets/hd';
import { StatusesPage } from '../pages/statuses';
import { CadreScreen } from '../pages/cadre';
import { PeopleScreen } from '../pages/people';
import { GuardScreen } from '../pages/guard';
import { OutsScreen } from '../pages/outs';
import { NotesScreen } from '../pages/notes';
import { VehiclesScreen } from '../pages/vehicles';
import { WeaponsScreen } from '../pages/weapons';
import { SCREEN_SOURCES } from './loaders';
import { SCREEN_IDS, type ScreenId } from './screenId';

export { SCREEN_IDS };
export type { Route, RouteParams, ScreenId } from './screenId';

// Settings, Diagnostics, Reports and the Guide load when you open them (and earlier, when prefetch.ts finds the app
// idle): less code to read when the app starts. See loaders.ts for the measured reason the others stay eager.
const lazyScreen = (id: keyof typeof SCREEN_SOURCES): ComponentType => SCREEN_SOURCES[id].component;

/** One row of the registry. `name` is the menu text; `hkai` is shown through {@link screenName} (ΗΚΑΙ or ΗΚΑΛ). */
export interface ScreenEntry {
  id: ScreenId;
  name: string;
  icon: ReactNode;
  component: ComponentType;
}

/** Keyed by `ScreenId`, so a missing or misspelled key is a compile error. The id is added below. */
const TABLE: Record<ScreenId, Omit<ScreenEntry, 'id'>> = {
  home: { name: 'Σήμερα', icon: Icon.home, component: TodayScreen },
  people: { name: 'Στρατιώτες', icon: Icon.people, component: PeopleScreen },
  cadre: { name: 'Στελέχη', icon: Icon.cadre, component: CadreScreen },
  rooms: { name: 'Θάλαμοι', icon: Icon.bed, component: lazyScreen('rooms') },
  guard: { name: 'Υπηρεσίες', icon: Icon.guard, component: GuardScreen },
  outs: { name: 'Εξοδούχοι', icon: Icon.out, component: OutsScreen },
  records: { name: 'Καταστάσεις', icon: Icon.med, component: StatusesPage },
  strength: { name: 'Δύναμη', icon: Icon.strength, component: StrengthScreen },
  hkai: { name: 'ΗΚΑΙ', icon: Icon.file, component: HkaiScreen },
  weapons: { name: 'Οπλισμός', icon: Icon.weapon, component: WeaponsScreen },
  vehicles: { name: 'Οχήματα', icon: Icon.vehicle, component: VehiclesScreen },
  reports: { name: 'Έντυπα', icon: Icon.print, component: lazyScreen('reports') },
  hd: { name: 'Ημερήσια Διαταγή', icon: Icon.notes, component: HdTab },
  notes: { name: 'Σημειώσεις', icon: Icon.notes, component: NotesScreen },
  analyses: { name: 'Αναλύσεις', icon: Icon.strength, component: lazyScreen('analyses') },
  // its menu row is the last one of the group «Καταστάσεις» (NAV_GROUPS, PA.1)
  ends: { name: 'Λήξεις', icon: Icon.history, component: lazyScreen('ends') },
  // in the menus only when the office has a parent or children (Shell.tsx)
  exchange: { name: 'Ανταλλαγή', icon: Icon.file, component: lazyScreen('exchange') },
  history: { name: 'Ιστορικό', icon: Icon.history, component: HistoryScreen },
  templates: { name: 'Ρυθμίσεις', icon: Icon.gear, component: lazyScreen('templates') },
  guide: { name: 'Βοήθεια', icon: Icon.help, component: lazyScreen('guide') },
  // hidden: Ctrl+Shift+D or the search box
  diag: { name: 'Διάγνωση', icon: Icon.gear, component: lazyScreen('diag') },
};

/** Every screen by id. */
export const SCREENS = Object.fromEntries(SCREEN_IDS.map((id) => [id, { id, ...TABLE[id] }])) as Record<
  ScreenId,
  ScreenEntry
>;

/**
 * The name shown in the menu. ΗΚΑΙ is called ΗΚΑΛ in a company (Settings › Unit and forms), so it is read when
 * drawn.
 * @param view - screen id
 */
export const screenName = (view: ScreenId): string => (view === 'hkai' ? HK() : SCREENS[view].name);

/**
 * One sub row of a folding group (PA.1): a page of a screen, drawn as a menu row of its own.
 * `param` is the route param that tells the page apart (`stTab` of `records`); a sub row is active when the route is its
 * `screen` and the param has that value (`fallback` when the route has none).
 */
export interface NavSub {
  /** Stable key: the badge number and the test find the row by it. */
  key: string;
  screen: ScreenId;
  param?: { name: string; value: string; fallback?: string };
  label: string;
  icon: ReactNode;
}

/**
 * One block of the side menu: a small heading (empty for the unlabelled block) and its screens in visual order.
 * `subs` makes a folding group: the heading is a button, the rows are {@link NavSub}s and `items` is empty.
 */
export interface NavGroup {
  label: string;
  items: readonly ScreenId[];
  subs?: readonly NavSub[];
  /** A group of screens that folds like «Καταστάσεις»: its name in a sentence and its icon in the narrow menu. */
  fold?: { name: string; icon: ReactNode };
}

/**
 * The rows of the group «Καταστάσεις»: one for each kind of status, then «Λήξεις». They all open the screen `records`
 * (so Alt+6 and Ctrl+K are as before) except «Λήξεις».
 * @decision Michael 15/12 (mockups B1–B7): the five tabs of «Καταστάσεις» became menu rows; the group folds on a short window.
 */
export const STATUS_SUBS: readonly NavSub[] = [
  { key: 'med', screen: 'records', param: { name: 'stTab', value: 'med', fallback: 'med' }, label: 'Ιατρικά', icon: Icon.med },
  { key: 'pun', screen: 'records', param: { name: 'stTab', value: 'pun' }, label: 'Ποινές', icon: Icon.shield },
  { key: 'leave', screen: 'records', param: { name: 'stTab', value: 'leave' }, label: 'Άδειες', icon: Icon.star },
  { key: 'req', screen: 'records', param: { name: 'stTab', value: 'req' }, label: 'Αιτήσεις', icon: Icon.file },
  { key: 'kin', screen: 'records', param: { name: 'stTab', value: 'kin' }, label: 'Κινήσεις', icon: Icon.back },
  { key: 'ends', screen: 'ends', label: 'Λήξεις', icon: Icon.history },
];

// «Βοήθεια» has «?» top right and F1; History, Legend and Back live in the «⋯» menu of the top bar.
/**
 * Side menu, top block, in the order they are drawn. The visual order is NOT the Alt+digit order ({@link NAV_ALL}).
 * @decision Michael 9/11: groups ΗΜΕΡΑ · ΑΝΘΡΩΠΟΙ · ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ, then Notes alone (direction B).
 * @decision Michael 15/12 (card): «Αναλύσεις» has its own row after Έντυπα; in a short window the rows are 30 px (tokens.css; 31 before «Θάλαμοι»).
 * @decision Michael 15/12 (mockups B1–B7, PA.1): «Καταστάσεις» is its own group after ΑΝΘΡΩΠΟΙ, with a row for each kind.
 * @decision Michael 22/12: «Χαρτιά και υλικό» folds like «Καταστάσεις».
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  { label: 'ΗΜΕΡΑ', items: ['home', 'guard', 'outs', 'strength', 'hkai'] },
  { label: 'ΑΝΘΡΩΠΟΙ', items: ['people', 'cadre', 'rooms'] },
  { label: 'ΚΑΤΑΣΤΑΣΕΙΣ', items: [], subs: STATUS_SUBS },
  {
    label: 'ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ',
    items: ['reports', 'analyses', 'hd', 'weapons', 'vehicles', 'exchange'],
    fold: { name: 'Χαρτιά και υλικό', icon: Icon.file },
  },
  { label: '', items: ['notes'] },
];
/** Every screen of the top block of the side menu, flat. */
export const NAV_MAIN: readonly ScreenId[] = [
  ...new Set(NAV_GROUPS.flatMap((g) => [...g.items, ...(g.subs ?? []).map((sub) => sub.screen)])),
];
/** Side menu, block pushed to the bottom. */
export const NAV_MORE: readonly ScreenId[] = ['templates'];

/**
 * Alt+1 … Alt+9 open these nine screens in this order, Alt+0 opens Settings. Reports have Ctrl+E; Notes come from the
 * menu and a new note with Ctrl+Shift+N.
 * @decision Michael 9/11: frozen literal. The shortcuts must not follow the visual order of {@link NAV_GROUPS}.
 * @see test/shell-nav.test.ts
 */
export const NAV_ALL: readonly ScreenId[] = [
  'home',
  'people',
  'cadre',
  'guard',
  'outs',
  'records',
  'strength',
  'hkai',
  'weapons',
  'templates',
];

/**
 * Screens with tabs that always open on the first tab when entered from the menu.
 * @decision Michael 18/10: Reports open on the list, not on a form-creation page (`FORM_PARAM`).
 * @decision U5: «Καταστάσεις» opens on its first tab (Ιατρικά) from the menu; ΗΚΑΙ has no tabs any more.
 */
export const MENU_TAB: Partial<Record<ScreenId, string>> = { records: 'stTab', reports: FORM_PARAM };
/**
 * A page inside a screen (not a tab) that a press on the menu row leaves: the row «ΗΚΑΙ» opens the ΗΚΑΙ of the day, never
 * its «Στήσιμο» page (route param `hkset`; PC.6c). «Θάλαμοι» opens the overview, not one room (`rmId`).
 * @see test/pc6c-hkai-menu.test.ts
 */
export const MENU_PAGE: Partial<Record<ScreenId, string>> = { hkai: 'hkset', rooms: 'rmId' };

/** Phone bottom bar. */
export const MOBILE_MAIN: readonly ScreenId[] = ['home', 'people', 'guard', 'outs'];
/** Phone «Άλλα» sheet. */
export const MOBILE_MORE: readonly ScreenId[] = [
  'cadre',
  'rooms',
  'records',
  'strength',
  'hkai',
  'weapons',
  'vehicles',
  'reports',
  'analyses',
  'hd',
  'exchange',
  'notes',
  'history',
  'templates',
  'guide',
];
