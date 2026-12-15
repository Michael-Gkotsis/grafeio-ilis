// Ctrl + / Ctrl = / Ctrl − / Ctrl 0 change the size of the whole window (PE.3), and the one-time letters note.
// Purpose: `useZoomKeys(prefs, set)` moves the saved `zoom` along the four steps; `useLettersNote` shows «Τα γράμματα μεγάλωσαν» once.
// Does NOT: set the zoom itself (`applyPrefs` does, when the pref changes) or decide the keys (sizePrefs.ts `zoomKey`).
// Owner layer: renderer/app. Why: Electron has no menu in the shipped app (`Menu.setApplicationMenu(null)`), so no key zooms by
//   default; these keys are not one of the 19 shortcuts of shortcuts.ts and clash with none of them.
// Covering test: test/pe3-size.test.ts.
import { useEffect, useRef } from 'react';
import type { PrefsValue } from '../shared/lib/prefs';
import { LETTERS_NOTE, needsLettersNote, zoomAfterKey, zoomKey, zoomOf } from '../shared/lib/sizePrefs';
import { useToast } from '../shared/ui';

/** Listens for the zoom keys for as long as the shell is mounted. */
export function useZoomKeys({ prefs, set }: Pick<PrefsValue, 'prefs' | 'set'>) {
  const now = useRef(100);
  now.current = zoomOf(prefs);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = zoomKey(e);
      if (!k) return;
      e.preventDefault();
      set('zoom', zoomAfterKey(now.current, k));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [set]);
}

/**
 * Q22 (Michael 15/12): a user who had the app before PE.3 gets «Μεγάλα» and one note. A new PC (no saved prefs when
 * the shell first drew) only gets `sizeSeen` so it never sees the note.
 */
export function useLettersNote({ prefs, set }: Pick<PrefsValue, 'prefs' | 'set'>) {
  const toast = useToast();
  // read during the first render: usePrefsState saves the prefs only in an effect, after it
  const had = useRef<boolean | null>(null);
  if (had.current === null) had.current = hadSavedPrefs();
  const pending = useRef(true);
  useEffect(() => {
    if (!pending.current || prefs.sizeSeen) return;
    pending.current = false;
    if (needsLettersNote(prefs, had.current === true)) toast({ text: LETTERS_NOTE });
    set('sizeSeen', true);
  }, [prefs, set, toast]);
}

/** True when `grafeio.prefs` exists in storage (an unreadable storage counts as a new PC). */
function hadSavedPrefs(): boolean {
  try {
    return localStorage.getItem('grafeio.prefs') !== null;
  } catch {
    return false;
  }
}

/** Both PE.3 hooks for the shell, in one call. */
export function useSizePrefs(prefsV: Pick<PrefsValue, 'prefs' | 'set'>) {
  useZoomKeys(prefsV);
  useLettersNote(prefsV);
}
