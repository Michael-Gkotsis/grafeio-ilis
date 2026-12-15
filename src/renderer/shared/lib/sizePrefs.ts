// Size of the whole window and size of the letters (PE.3): the pure rules.
// Purpose: the four zoom steps, the three letter sizes, how old prefs are read, the 125% warning, the sample line.
// Does NOT: touch the window, localStorage or React (prefs.ts applies and saves; `useZoomKeys` listens to the keys).
// Owner layer: renderer/shared/lib. Why: `grafeio.prefs` is a frozen contract, so both values are OPTIONAL fields
//   (`zoom`, `letters`, `sizeSeen`); a prefs object without them must read as «100%» and «Μεγάλα».
// Covering test: test/pe3-size.test.ts.

/** The zoom steps in percent. Ctrl + / Ctrl − move along this list only. */
export const ZOOM_STEPS = [90, 100, 110, 125] as const;
export type ZoomPct = (typeof ZOOM_STEPS)[number];

/** The three sizes of letters: `n` Κανονικά (the sizes of before PE.3), `l` Μεγάλα (new default), `xl` Πολύ μεγάλα. */
export type Letters = 'n' | 'l' | 'xl';

/** Shown on the screen and in the sample box. */
export const LETTERS_LABEL: Record<Letters, string> = { n: 'Κανονικά', l: 'Μεγάλα', xl: 'Πολύ μεγάλα' };

/** The window of «Δείγμα · 110% · Μεγάλα γράμματα». */
export const LETTERS_SAMPLE: Record<Letters, string> = { n: 'Κανονικά', l: 'Μεγάλα', xl: 'Πολύ μεγάλα' };

/** Text of the one-time message for a user who had the app before PE.3 (@decision Michael 15/12, Q22). */
export const LETTERS_NOTE = 'Τα γράμματα μεγάλωσαν. Άλλαξέ το στις Ρυθμίσεις › Εμφάνιση.';

/**
 * Multiplier of every font size of the screens for each letter size (`--ls` in base.css; the build multiplies each
 * `font-size` and `--t-*` by it, see scripts/postcss-letters.mjs). `l` is about +1 px on a 13 px text, `xl` about +2 px.
 */
export const LETTERS_SCALE: Record<Letters, number> = { n: 1, l: 1.08, xl: 1.16 };

/** The saved zoom in percent; a missing, damaged or unknown value is 100. */
export function zoomOf(p: { zoom?: number }): ZoomPct {
  return ZOOM_STEPS.find((z) => z === p.zoom) ?? 100;
}

/** The saved letter size; a missing or unknown value is `l` (Μεγάλα, the new default). */
export function lettersOf(p: { letters?: string }): Letters {
  return p.letters === 'n' || p.letters === 'xl' ? p.letters : 'l';
}

/**
 * One step of Ctrl + (`dir` 1) or Ctrl − (`dir` -1) from `current`. At the end of the list it stays there.
 * @param current - any number: a value between two steps goes to the nearest step first
 */
export function stepZoom(current: number, dir: 1 | -1): ZoomPct {
  const at = ZOOM_STEPS.reduce(
    (best, z, i) => (Math.abs(z - current) < Math.abs(ZOOM_STEPS[best] - current) ? i : best),
    0,
  );
  return ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, at + dir))];
}

/** What a key press means for the zoom: Ctrl + / Ctrl = (in), Ctrl − (out), Ctrl 0 (100%); `null` for any other key. */
export function zoomKey(e: {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): 'in' | 'out' | 'reset' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') return 'in';
  if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') return 'out';
  if (e.key === '0' || e.code === 'Numpad0') return 'reset';
  return null;
}

/** The next zoom for a key (`null` = the key is not a zoom key). */
export function zoomAfterKey(current: number, key: 'in' | 'out' | 'reset'): ZoomPct {
  return key === 'reset' ? 100 : stepZoom(current, key === 'in' ? 1 : -1);
}

/**
 * The warning under the zoom row: only at 125% on a screen of 1024×768 or smaller.
 * @returns the Greek sentence with the real screen size, or `null`
 */
export function zoomWarning(zoom: number, screenW: number, screenH: number): string | null {
  if (zoom < 125 || screenW > 1024 || screenH > 768) return null;
  return `Η οθόνη σου είναι ${screenW}×${screenH}. Με 125% κάποια κουμπιά δεν χωρούν. Προτείνεται ως 110%.`;
}

/** The title of the sample box, e.g. «Δείγμα · 110% · Μεγάλα γράμματα». */
export function sampleTitle(zoom: number, letters: Letters): string {
  return `Δείγμα · ${zoom}% · ${LETTERS_SAMPLE[letters]} γράμματα`;
}

/**
 * Whether the one-time note «Τα γράμματα μεγάλωσαν» shows: the prefs were saved before PE.3 (they exist and have no
 * `sizeSeen`) and the user has not chosen a letter size yet. A new PC (no saved prefs) never sees it.
 */
export function needsLettersNote(p: { letters?: string; sizeSeen?: boolean }, hadPrefs: boolean): boolean {
  return hadPrefs && !p.sizeSeen && p.letters === undefined;
}
