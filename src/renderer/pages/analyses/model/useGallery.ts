// The gallery of ready questions: the chip that is on, the small pictures, and the queue that makes them.
//
// Purpose: `useGallery(m)` gives the chips, the cards of the chip, and `pic(question)` = the small picture kept for this
//   visit (or undefined while it is not made). While the gallery is open it asks the worker for the pictures of the
//   SHOWN cards, one at a time, in the order of the cards.
// Does NOT: draw (ui/Gallery.tsx), run the engine (the worker does) or keep anything after the screen closes: the
//   pictures are in a `Map` of a ref of this hook, never in module state.
// Owner layer: renderer/pages/analyses. Why: a picture is a real query on a PC that is 6–10× slower than a development
//   PC; a change of chip, of scope or leaving the gallery drops the queue (`dead`), so a late answer is never kept.
// Covering test: test/analyses-gallery.test.ts, test/analyses-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../shared/model';
import {
  FIRST_PIC_MS,
  cardsOf,
  galleryChips,
  miniOf,
  picKey,
  runQueue,
  type GalleryChip,
  type GroupPick,
  type Mini,
} from './gallery';
import { questionQuery, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { AnalysisModel } from './useAnalysis';

/** What `useGallery()` gives. */
export interface GalleryModel {
  chips: GalleryChip[];
  pick: GroupPick;
  setPick: (p: GroupPick) => void;
  cards: ReadyQuestion[];
  pic: (q: ReadyQuestion) => Mini | undefined;
}

/** The gallery for the scope of `m`; the queue runs only while `m.page` is 'gallery'. */
export function useGallery(m: AnalysisModel): GalleryModel {
  const { today } = useStore();
  const [pick, setPick] = useState<GroupPick>('all');
  const kept = useRef(new Map<string, Mini>());
  const [, setTick] = useState(0);
  const cards = cardsOf(pick);
  const open = m.page === 'gallery';
  const ids = cards.map((c) => c.id).join(',');
  useEffect(() => {
    if (!open) return;
    let dead = false;
    const make = async (q: ReadyQuestion) => {
      let mini: Mini = { kind: 'none' };
      try {
        mini = miniOf(q, await window.api.analysisRun(m.scope, questionQuery(q, today)));
      } catch {
        // a failed picture shows «—»
      }
      if (dead) return;
      kept.current.set(picKey(m.scope, q), mini);
      setTick((n) => n + 1);
    };
    // a macrotask between pictures gives the screen its turn to paint and to answer a press
    const pause = (first: boolean) => new Promise<void>((r) => setTimeout(r, first ? FIRST_PIC_MS : 0));
    void runQueue(cards, { done: (q) => kept.current.has(picKey(m.scope, q)), run: make, stopped: () => dead, pause });
    return () => {
      dead = true;
    };
    // `cards` is read through `ids` (its text)
  }, [open, m.scope, ids, today]);
  return {
    chips: galleryChips(),
    pick,
    setPick,
    cards,
    pic: (q) => kept.current.get(picKey(m.scope, q)),
  };
}
