// State and actions of the search box of «Ρυθμίσεις».
// Purpose: `useSettingsSearch`: the typed query, the results, the selected result, and opening a result.
// Does NOT: draw anything (ui/SettingsSearch.tsx) or save the query (it is local state, no localStorage key).
// Owner layer: renderer/pages/settings. Why: U11b; keeps the screen component short and the keys testable.
// Covering test: test/screens-settings-guide.test.ts (render), test/settings-index.test.ts (the search itself).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { requestLeave } from '../../../shared/lib/pending';
import { useNav, useStore } from '../../../shared/model';
import { isTabWhere, searchSettings, wordsOf, type SettingEntry } from './settingsIndex';
import { shownEntry, shownPath } from './settingsShown';

/** What the search box needs: values and handlers. */
export interface SettingsSearch {
  q: string;
  /** True while there is something typed (the body shows results instead of the section). */
  on: boolean;
  setQ: (q: string) => void;
  results: SettingEntry[];
  /** The path line under a result, in the words of the open functions. */
  path?: (where: SettingEntry['where']) => string;
  words: string[];
  /** Index of the selected result. */
  pick: number;
  setPick: (i: number) => void;
  open: (entry: SettingEntry) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** Put on the element that holds the section: it is scrolled into view after a result opened it. */
  bodyRef: RefObject<HTMLDivElement>;
}

/**
 * @param section - the open section key, so the page scrolls to the card once the result has opened it
 */
export function useSettingsSearch(section: string): SettingsSearch {
  const nav = useNav();
  const { settings } = useStore().state;
  const [q, setQuery] = useState('');
  const [pick, setPick] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const scroll = useRef(false);
  // a result about a closed function (Ρυθμίσεις › Λειτουργίες) is left out (main #421)
  const results = useMemo(() => searchSettings(q).flatMap((e) => shownEntry(settings, e) ?? []), [q, settings]);
  const setQ = (next: string) => {
    setQuery(next);
    setPick(0);
  };
  // Scroll after the render that shows the opened card; `scrollIntoView` is missing in the test DOM.
  useEffect(() => {
    if (!scroll.current) return;
    scroll.current = false;
    bodyRef.current?.scrollIntoView?.({ block: 'start' });
  }, [section, q]);
  const open = (entry: SettingEntry) =>
    requestLeave(() => {
      scroll.current = !(isTabWhere(entry.where) && entry.where.card);
      setQ('');
      const where = entry.where;
      if (isTabWhere(where)) nav.set({ tab: where.tab, sform: where.form, card: where.card });
      else nav.go(where.view, where.params);
    });
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && q) {
      e.preventDefault();
      e.stopPropagation();
      setQ('');
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return;
      e.preventDefault();
      setPick((pick + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    } else if (e.key === 'Enter' && results[pick]) {
      e.preventDefault();
      open(results[pick] as SettingEntry);
    }
  };
  return {
    q,
    on: q.trim() !== '',
    setQ,
    results,
    path: (w) => shownPath(settings, w),
    words: wordsOf(q),
    pick,
    setPick,
    open,
    onKeyDown,
    bodyRef,
  };
}
