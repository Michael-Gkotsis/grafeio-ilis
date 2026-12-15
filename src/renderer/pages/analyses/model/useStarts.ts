// How the editor of «Αναλύσεις» is opened: the page (gallery or editor), the way of editing, and the four ways in.
//
// Purpose: `useStarts(today, set)` holds `page` and `how` and gives `fresh` («Νέα ανάλυση», «‹ Ερωτήσεις»), `blank`
//   («Από την αρχή…»), `startFrom` (a ready question) and `open` (a kept analysis); each one puts the question, the
//   chart and the open analysis in place and then chooses the page.
// Does NOT: run the question (useAnalysis.ts) or know the pictures of the gallery (useGallery.ts).
// Owner layer: renderer/pages/analyses. Why: apart from useAnalysis.ts to keep each hook under the size limit.
// Covering test: test/analyses-screen.test.ts.
import { useCallback, useState } from 'react';
import { questionQuery, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { ISODate } from '../../../../core/lib/dates';
import type { ChartKind, Query, SavedAnalysis } from '../../../../core/analytics/types';
import { newQuery } from './edit';

/** The screen shows the ready questions («Νέα ανάλυση»), the editor of one question, the page of a ready analysis, or the «Πίνακας ελέγχου». */
export type Page = 'gallery' | 'edit' | 'ready' | 'board';
/** The editor shows the question as a sentence or as the list of data. Both edit the same question. */
export type How = 'words' | 'list';

/** The setters of the question that a start fills. */
export interface Setters {
  setQ: (q: Query) => void;
  setChart: (c: ChartKind) => void;
  setOpenId: (id: string | null) => void;
}
/** What `useStarts()` gives. */
export interface Starts {
  page: Page;
  how: How;
  setHow: (h: How) => void;
  fresh: () => void;
  blank: () => void;
  startFrom: (r: ReadyQuestion) => void;
  /** «Άνοιξε στην επεξεργασία» of a part: its query in the sentence, as a new analysis. */
  startQuery: (q: Query, chart: ChartKind) => void;
  /** The ready analysis that is open (page 'ready'). */
  readyId: string | null;
  openReady: (id: string) => void;
  open: (a: SavedAnalysis) => void;
  /** «Πίνακας ελέγχου». */
  openBoard: () => void;
}

/** The page, the way of editing, and the four ways in. */
export function useStarts(today: ISODate, { setQ, setChart, setOpenId }: Setters, pinned = false): Starts {
  // the screen opens on the board when a card is pinned (L25.6), else on the gallery as before
  const [page, setPage] = useState<Page>(pinned ? 'board' : 'gallery');
  const [how, setHow] = useState<How>('words');
  const [readyId, setReadyId] = useState<string | null>(null);
  const enter = useCallback(
    (q: Query, chart: ChartKind, id: string | null) => {
      setQ(q);
      setChart(chart);
      setOpenId(id);
      setHow('words');
      setPage('edit');
    },
    [setQ, setChart, setOpenId],
  );
  const fresh = useCallback(() => {
    setOpenId(null);
    setReadyId(null);
    setPage('gallery');
  }, [setOpenId]);
  const openReady = useCallback((id: string) => {
    setReadyId(id);
    setPage('ready');
  }, []);
  const openBoard = useCallback(() => setPage('board'), []);
  const startQuery = useCallback((q: Query, chart: ChartKind) => enter(q, chart, null), [enter]);
  const blank = useCallback(() => enter(newQuery(today), 'auto', null), [enter, today]);
  const startFrom = useCallback((r: ReadyQuestion) => enter(questionQuery(r, today), r.chart, null), [enter, today]);
  const open = useCallback((a: SavedAnalysis) => enter(a.query, a.chart, a.id), [enter]);
  return { page, how, setHow, fresh, blank, startFrom, startQuery, readyId, openReady, open, openBoard };
}
