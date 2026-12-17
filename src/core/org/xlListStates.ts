// The words a clerk may write in the ΚΑΤΑΣΤΑΣΗ column of the list of an office with no app (pure).
//
// Purpose: `stateFromWord` turns a typed word into a list state (present, prevented, absent) or says nobody knows it.
// Does NOT: read a sheet (xlList.ts) or count anybody.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: a clerk types «ΑΔΕΙΑ» or «ΥΠΗΡΕΣΙΑ», not the three words of the drop-down. The words follow the app's own ΗΚΑΙ columns
//   (`HK_K` prevented, `HK_A` absent: full and short names), plus a small table of common words (`EXTRA_STATE_WORDS`).
// Covering test: test/levels-noapp-states.test.ts.
import { upperKey } from '../lib/text';
import { HK_A, HK_K } from '../people/hkRows';

/** A state of the list: p = ΠΑΡΩΝ, k = ΚΩΛΥΟΜΕΝΟΣ, a = ΑΠΩΝ, u = a word nobody knows (counted in no column). */
export type KnownState = 'p' | 'k' | 'a';

/** Common words that are not a name of a ΗΚΑΙ column. Capitals, no accents (`wordKey`). */
export const EXTRA_STATE_WORDS: Record<KnownState, readonly string[]> = {
  p: ['ΠΑΡΩΝ', 'ΠΑΡΟΝ', 'ΠΑΡΩΝΤΑΣ', 'ΠΑΡΟΝΤΑΣ', 'ΠΑΡΟΥΣΑ', 'ΠΑΡ'],
  k: [
    'ΚΩΛΥΟΜΕΝΟΣ',
    'ΚΩΛΥΟΜΕΝΟΙ',
    'ΥΠΗΡΕΣΙΑ',
    'ΣΚΟΠΙΑ',
    'ΣΤΕΠ',
    'ΕΥ',
    'ΕΞΟΔΟΣ',
    'ΙΑΤΡΕΙΟ',
    'ΜΑΓΕΙΡΕΙΟ',
    'ΦΡΟΥΡΑ',
    'ΤΙΜΩΡΙΑ',
  ],
  a: [
    'ΑΠΩΝ',
    'ΑΠΟΝ',
    'ΑΠΟΝΤΑΣ',
    'ΑΔΕΙΑ',
    'ΑΔ',
    'ΑΝΑΡΡΩΤΙΚΗ',
    'ΝΟΣΟΚΟΜΕΙΟ',
    'ΑΠΟΣΠΑΣΗ',
    'ΦΥΛΑΚΗ',
    'ΛΙΠΟΤΑΞΙΑ',
    'ΑΥΘΑΙΡΕΤΗ ΑΠΟΥΣΙΑ',
    'ΑΝΑΡΡΩΤΙΚΗ ΑΔΕΙΑ',
    'ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ',
  ],
};

// The key of a word: capitals, no accents, no dots, one space.
const wordKey = (w: string): string => upperKey(w).replace(/\./g, '').replace(/\s+/g, ' ').trim();

const table = (): Map<string, KnownState> => {
  const m = new Map<string, KnownState>();
  const put = (words: readonly string[], s: KnownState) => {
    for (const w of words) if (w && !m.has(wordKey(w))) m.set(wordKey(w), s);
  };
  // the app's own columns first, so the table follows them
  put(EXTRA_STATE_WORDS.p, 'p');
  put(
    HK_K.filter(([k]) => k !== 'bl').flatMap(([, s, l]) => [s, l]),
    'k',
  );
  put(
    HK_A.flatMap(([, s, l]) => [s, l]),
    'a',
  );
  put(EXTRA_STATE_WORDS.k, 'k');
  put(EXTRA_STATE_WORDS.a, 'a');
  return m;
};

let cached: Map<string, KnownState> | null = null;

/** The state of a typed word; null when nobody knows it. An empty word is not judged here (the caller reads it as present). */
export function stateFromWord(word: string): KnownState | null {
  cached ??= table();
  return cached.get(wordKey(word)) ?? null;
}
