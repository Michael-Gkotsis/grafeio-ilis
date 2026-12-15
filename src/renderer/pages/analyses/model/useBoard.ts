// The state of the «Πίνακας ελέγχου»: the period, the answer of each card and of the four key-number tiles.
//
// Purpose: `useBoard(m)` gives the period (`span`, `setSpan`), the cards with their answers and the four tiles. The questions are
//   asked ONE AT A TIME through `analysisRun` (`runQueue` of gallery.ts): the tiles first, then the cards in order, with a
//   macrotask between them so the page paints first and a press is answered.
// Does NOT: draw (ui/Board.tsx), change the cards (the dialog runs `setBoard`) or save the period (screen state only).
// Owner layer: renderer/pages/analyses. Why: a change of period, scope or cards drops the queue (`dead`) and the answers of
//   the cards, so a late answer is never kept; the tiles keep their old numbers until the new ones come (no jump to «…»).
// Covering test: test/analyses-board.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { QSpan } from '../../../../core/analytics/questions';
import type { Query, SavedAnalysis } from '../../../../core/analytics/types';
import { useStore } from '../../../shared/model';
import { boardCards, cardQuery, DEFAULT_PERIOD, tilePlan, tileViews, type TileAsk, type TileView } from './board';
import { runQueue } from './gallery';
import type { AnalysisModel } from './useAnalysis';
import type { PartAnswer } from './useReady';

/** A card with the question it asks now and its answer. */
export interface CardItem {
  a: SavedAnalysis;
  q: Query;
  answer: PartAnswer;
}
/** What `useBoard()` gives. */
export interface BoardModel {
  span: QSpan;
  setSpan: (s: QSpan) => void;
  cards: CardItem[];
  tiles: TileView[];
  /** The question each tile opens in the editor. */
  asks: TileAsk[];
}
type Job = { id: string; q: Query };

/** The board of the screen `m`. */
export function useBoard(m: AnalysisModel): BoardModel {
  const { today, state } = useStore();
  const [span, setSpan] = useState<QSpan>(DEFAULT_PERIOD);
  const [answers, setAnswers] = useState<Record<string, PartAnswer>>({});
  const kept = boardCards(state.analyses ?? []);
  const items = useMemo(
    () => kept.map((a) => ({ a, q: cardQuery(a, span, today) })),
    [JSON.stringify(kept.map((a) => [a.id, a.query])), span, today],
  );
  const asks = useMemo(() => tilePlan(today), [today]);
  const shownScope = useRef<unknown>(null);
  const open = m.page === 'board';
  const key = JSON.stringify(items.map((i) => [i.a.id, i.q]));
  useEffect(() => {
    if (!open) return;
    let dead = false;
    // another office: nothing of the old answers is true; the same office: the tiles keep their numbers until the new ones come
    const sameScope = shownScope.current === m.scope;
    shownScope.current = m.scope;
    setAnswers((prev) =>
      sameScope ? Object.fromEntries(Object.entries(prev).filter(([k]) => k.startsWith('tile:'))) : {},
    );
    const jobs: Job[] = [
      ...asks.map((t) => ({ id: 'tile:' + t.id, q: t.q })),
      ...items.map((i) => ({ id: i.a.id, q: i.q })),
    ];
    const make = async (job: Job) => {
      const put = (a: PartAnswer) => !dead && setAnswers((prev) => ({ ...prev, [job.id]: a }));
      try {
        const r = await window.api.analysisRun(m.scope, job.q);
        put(r.ok ? { state: 'query', q: job.q, table: r } : { state: 'error', error: r.error });
      } catch (e) {
        put({ state: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    };
    const pause = () => new Promise<void>((r) => setTimeout(r, 0));
    void runQueue(jobs, { done: () => false, run: make, stopped: () => dead, pause });
    return () => {
      dead = true;
    };
    // `items` is read through `key`; `asks` only changes with the day
  }, [open, m.scope, key, asks]);
  const cards = items.map((i) => ({ ...i, answer: answers[i.a.id] ?? ({ state: 'wait' } as const) }));
  return { span, setSpan, cards, tiles: tileViews(answers, today), asks };
}
