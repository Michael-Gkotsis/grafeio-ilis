// The state of the step «Στο χαρτί» of «Νέα υπηρεσία» (PC.4a).
// Purpose: `usePlace` keeps the answers (`PlaceAnswer`), gives the view `PlaceView` (the list with the new service in its place, the
//   choices of the look, the unit's Excel) and the actions (move, look, tick, «Παράλειψη»); `at` and `pending` are what the save needs.
// Does NOT: save or open the map (`AddBlockDialog` does) and does not change a setting.
// Owner layer: renderer/features/duty-blocks. Why: `BlockSteps` takes the step as a prop, so the wizard of the other section
//   (it passes none) keeps its 4 steps.
// Covering test: test/pc4-place-screen.test.ts.
import { useMemo, useState } from 'react';
import type { SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import type { BlockDef, Phase } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';
import type { PendingCopy } from '../../../shared/model';
import {
  PLACE_START,
  atOf,
  canMove,
  lookChoices,
  lookOf,
  pendingOf,
  posOf,
  shownOf,
  unitPaper,
  type PlaceAnswer,
  type UnitPaper,
} from './place';

/** What the step draws and does. */
export interface PlaceState {
  /** The services of the set, as they are on the paper now. */
  shown: BlockDef[];
  /** Where the new one stands (0…shown.length). */
  pos: number;
  /** The unit's own Excel of the set, null when it has none or no finished map. */
  paper: UnitPaper | null;
  /** The services «Όπως η υπηρεσία…» can copy, and the one in force (`''` = «Απλή»). */
  choices: SvcOpt[];
  like: string;
  /** The unit's Excel is ticked (and there is a look to copy). */
  excel: boolean;
  /** `at` of `addBlock` (undefined = at the end) and what the map receives (null = nothing to open). */
  at: number | undefined;
  pending(name: string): PendingCopy | null;
  move(dir: -1 | 1): void;
  canMove(dir: -1 | 1): boolean;
  setLook(value: string): void;
  setExcel(on: boolean): void;
  /** «Παράλειψη»: the service goes on the paper as today and the unit's Excel gets it only through «Χάρτης…». */
  skip(): void;
}

/** The answers of the step for the set `phase`. */
export function usePlace(phase: Phase): PlaceState {
  const { state } = useStore();
  const [a, setA] = useState<PlaceAnswer>(PLACE_START);
  const shown = useMemo(() => shownOf(state, phase), [state, phase]);
  const paper = useMemo(() => unitPaper(state, phase), [state, phase]);
  const choices = useMemo(() => lookChoices(paper), [paper]);
  const pos = posOf(a, shown);
  const like = lookOf(a, shown, pos, choices);
  const excel = a.excel && !!paper && !!like;
  const set = (patch: Partial<PlaceAnswer>) => setA((x) => ({ ...x, ...patch, pos: patch.pos ?? posOf(x, shown) }));
  return {
    shown,
    pos,
    paper,
    choices,
    like,
    excel,
    at: atOf(state, phase, pos),
    pending: (name) => pendingOf(state, phase, name, { ...a, pos }, paper),
    move: (dir) => canMove(shown, pos, dir) && set({ pos: pos + dir }),
    canMove: (dir) => canMove(shown, pos, dir),
    setLook: (value) => set({ look: value }),
    setExcel: (on) => set({ excel: on }),
    skip: () => setA({ ...PLACE_START, excel: false }),
  };
}
