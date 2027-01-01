// The PC's display preferences and the small localStorage helpers behind them.
// Purpose: theme, density, menu, Excel zoom, rank names, the ⚠ of the «Ημερολόγιο μήνα», the recent people for Ctrl+K; `load`/`save` for the other
//   per-PC keys (`grafeio.people`, `grafeio.quickAdd`).
// Does NOT: touch the database; if localStorage cannot be read (e.g. a locked disk) the app runs on the defaults.
// Owner layer: renderer/shared/lib. Why: every layer reads these, and the keys are a frozen contract.
// Covering test: test/prefs.test.ts.
// FROZEN: the keys `grafeio.prefs`, `grafeio.nav` (old menu key, migrated once) and `grafeio.recent`, and the JSON
//   format they are written in (CLAUDE.md hard rule 3).
import { createContext, useContext } from 'react';
import type { CardTicks } from './cardPrefs';
import { dockOf } from './dockPrefs';
import { tipsOf } from './tipsPrefs';
import { lettersOf, zoomOf } from './sizePrefs';

export interface Prefs {
  theme: 'auto' | 'light' | 'dark';
  density: 'normal' | 'compact';
  nav: 'auto' | 'full' | 'rail';
  xlZoom: 'fit' | '100';
  rankNames: boolean;
  /** «Δείξε ⚠» of the «Ημερολόγιο μήνα» (main #438): the warnings on the duty cells. */
  calWarn: boolean;
  /** The alert of the Excel files that the user closed on «Σήμερα» (PR 2.9, optional): its words; a different alert shows again. */
  srcSeen?: string;
  /** «Τέλος άδειας σήμερα» of «Σήμερα»: the day and the ids of the leaves the user said came back (PR 3.1, optional): «ΕΕΕΕ-ΜΜ-ΗΗ:id,id». */
  endSeen?: string;
  /** Zoom of the whole window in percent (PE.3, optional; missing = 100). Steps: `ZOOM_STEPS` in sizePrefs.ts. */
  zoom?: number;
  /** Size of the letters (PE.3, optional; missing = 'l' = Μεγάλα). */
  letters?: 'n' | 'l' | 'xl';
  /** The one-time note «Τα γράμματα μεγάλωσαν» was shown or is not needed (PE.3, optional). */
  sizeSeen?: boolean;
  /** Width of the side windows (PE.6, optional; missing = 'wide' = Φαρδύ). See dockPrefs.ts. */
  dock?: 'narrow' | 'wide';
  /** Help on the fields (PE.5, optional; missing = 'q' = with «?»). See tipsPrefs.ts. */
  tips?: 'q' | 'hover' | 'off';
  /** Width in px of the soldier card, as the user dragged it (PR 2.31, optional; missing = 40% of the window). See cardPrefs.ts. */
  cardW?: number;
  /** The remembered ticks of «Εξαγωγή καρτέλας», soldiers (`p`) and cadre (`c`) apart (optional). See cardPrefs.ts. */
  cardPick?: { p?: CardTicks; c?: CardTicks };
  /** The own fields shown as columns in Στρατιώτες and Στελέχη (optional; field ids, see ownColPrefs.ts). */
  ownCols?: import('./ownColPrefs').OwnColsPref;
  /** The view of «Αναλύσεις» that opens first on this PC (optional; missing or an id with no view = the first own view). */
  tvFirst?: string;
  /** How a view that cannot be changed opens on this PC (view id → look; optional, missing = table). */
  tvLook?: Record<string, import('../../../core/tableview/chartLook').ViewLook>;
}
export const DEFAULT_PREFS: Prefs = {
  theme: 'auto',
  density: 'normal',
  nav: 'auto',
  xlZoom: 'fit',
  rankNames: true,
  calWarn: true,
};
const KEY = 'grafeio.prefs';

/**
 * Reads a JSON object from localStorage on top of `fallback`.
 * @returns always a new object (the defaults are never changed by whoever changes the result); `fallback` copy when
 *   the key is missing, not JSON, or localStorage cannot be read
 */
export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}
/** Writes `v` as JSON; a failing localStorage is ignored (the setting simply is not remembered). */
export function save(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* no storage */
  }
}
/** The saved preferences; migrates the old `grafeio.nav` key once into `nav` and deletes it. */
export function loadPrefs(): Prefs {
  const p = load(KEY, DEFAULT_PREFS);
  // Old menu key (before the display settings existed): moves into the preferences once and is removed.
  try {
    const old = localStorage.getItem('grafeio.nav');
    if (old) {
      if (p.nav === 'auto') p.nav = old === 'rail' ? 'rail' : 'full';
      save(KEY, p);
      localStorage.removeItem('grafeio.nav');
    }
  } catch {
    /* nothing */
  }
  return p;
}
export const savePrefs = (p: Prefs) => save(KEY, p);

/**
 * Theme, density and letter size go to attributes on <html>, so only the CSS reacts (no re-render); the zoom goes to the
 * window (`api.setZoom`).
 */
export function applyPrefs(p: Prefs) {
  const r = document.documentElement;
  if (p.theme === 'auto') r.removeAttribute('data-theme');
  else r.setAttribute('data-theme', p.theme);
  r.setAttribute('data-density', p.density);
  r.setAttribute('data-letters', lettersOf(p));
  r.setAttribute('data-dock', dockOf(p));
  r.setAttribute('data-tips', tipsOf(p));
  // the same factor again is harmless; with no api yet (browser mode before the mock is made) the next call sets it
  globalThis.window?.api?.setZoom?.(zoomOf(p) / 100); // globalThis.window: also runs in tests with no window
}

export interface PrefsValue {
  prefs: Prefs;
  set<K extends keyof Prefs>(k: K, v: Prefs[K]): void;
  rail: boolean;
}
export const PrefsCtx = createContext<PrefsValue>({ prefs: DEFAULT_PREFS, set: () => {}, rail: false });
export const usePrefs = () => useContext(PrefsCtx);
/** Row height in the lists (VirtualList): smaller in the compact density. */
export const useRowH = (normal: number, compact: number) => (usePrefs().prefs.density === 'compact' ? compact : normal);

// Recent people for Ctrl+K (person numbers only)
const RECENT = 'grafeio.recent';
/** Person ids opened recently, newest first (at most 5); `[]` when the key is missing or damaged. */
export function recentPeople(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) || '[]');
    return Array.isArray(v) ? v.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}
/** Puts `pid` first in the recent list (no duplicates, at most 5). */
export function pushRecent(pid: number) {
  save(RECENT, [pid, ...recentPeople().filter((x) => x !== pid)].slice(0, 5));
}
