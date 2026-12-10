// The old texts of the form inside the two dialogs «Χάρτης…»: the answers of the user as changes of the draft.
//
// Purpose: `useServicesOld` (services and Εξοδούχοι map) and `useHkOld` (ΗΚΑΙ map) give a dialog its `OldProps`: the old
//   cells with no answer and the four actions «Δέξου τις προτάσεις», «Άδειασέ τα όλα», «Μένει όπως είναι», «Δείξε τα».
// Does NOT: find old cells (model/old.ts and core/excel-in/cellMapOld.ts do), draw anything or talk to main.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the two dialogs keep their cells in different drafts (a `Draft` of cells, or the cells of the headings and the back
//   page), so each has its own way to put an answer into the map; the boxes are the same (ui/OldBox.tsx).
// Covering test: test/cell-map-old-screen.test.ts.
import type { AppState } from '../../../../core/model/state';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import type { HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import type { OldCell } from '../../../../core/excel-in/cellMapOld';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { withOld, type Draft } from './draft';
import { answerOld, splitOld, useOldCells, useOldSheets, type OldAnswer, type OldProps } from './old';
import type { useHkBack } from './useHkBack';

/** What `useServicesOld` needs from the dialog. */
export interface ServicesOldIn {
  model: MapScreen | null;
  /** The other sheet on the screen (`side`: null = the sheet of the map) and how to open one (`go`, empty = the map's). */
  other: { side: MapScreen | null; go(sheet: string): Promise<void> };
  /** The draft as it is saved, how to change it as it is saved, and the selection. */
  draft: { d: Draft; editRaw(change: (d: Draft) => Draft): void; setSel(refs: string[]): void };
  outs: boolean;
  state: AppState;
}

/** The old cells of the services or Εξοδούχοι dialog with their actions. */
export function useServicesOld(c: ServicesOldIn): OldProps {
  const { other, draft } = c;
  const main = c.model?.sheet || '';
  const view = other.side?.sheet || main;
  const cells = useOldCells({
    sheets: useOldSheets(c.model, other.side),
    main,
    slots: [...draft.d.slots, ...draft.d.props],
    keep: draft.d.keep,
    kind: c.outs ? 'outs' : 'services',
    state: c.state,
    ops: draft.d.ops,
    seen: c.model?.saved?.seen,
  });
  const answer = (how: OldAnswer) => (list: OldCell[]) => draft.editRaw((x) => withOld(x, how, list, main));
  return {
    cells,
    main,
    view,
    accept: answer('accept'),
    blank: answer('blank'),
    keep: answer('keep'),
    perm: answer('perm'),
    show: () => {
      const here = cells.filter((cell) => cell.sheet === view);
      if (here.length) draft.setSel(here.map((cell) => cell.ref));
      else if (cells[0]) void other.go(cells[0].sheet === main ? '' : cells[0].sheet);
    },
  };
}

/** What `useHkOld` needs from the dialog. */
export interface HkOldIn {
  model: MapScreen | null;
  hb: ReturnType<typeof useHkBack>;
  /** The draft of the front page, how to change it, and the selection. */
  draft: { d: HkDraft; edit(change: (d: HkDraft) => HkDraft): void; setSel(refs: string[]): void };
  state: AppState;
  /** Cells said one by one on the sheet of the front page. */
  setOwn(add: MapSlot[], drop: string[]): void;
}

/** The old cells of the ΗΚΑΙ dialog with their actions: the front sheet cells are the draft's own, the others go to `hb`. */
export function useHkOld(c: HkOldIn): OldProps {
  const { hb, draft } = c;
  const d = draft.d;
  const main = c.model?.sheet || '';
  const view = hb.view || main;
  const cells = useOldCells({
    sheets: useOldSheets(c.model, hb.sideModel),
    main,
    slots: hb.all,
    keep: d.keep,
    kind: 'hkai',
    seen: c.model?.saved?.seen,
    state: c.state,
  });
  const answer = (how: OldAnswer) => (list: OldCell[]) => {
    const { add, keep } = answerOld(how, list, d.keep, main);
    const { own, side } = splitOld(add);
    draft.edit((x) => ({ ...x, keep }));
    if (own.length) c.setOwn(own, []);
    if (side.length) hb.putOld(side);
    draft.setSel([]);
  };
  return {
    cells,
    main,
    view,
    accept: answer('accept'),
    blank: answer('blank'),
    keep: answer('keep'),
    perm: answer('perm'),
    show: () => {
      const here = cells.filter((cell) => cell.sheet === view);
      if (here.length) draft.setSel(here.map((cell) => cell.ref));
      else if (cells[0]) void hb.go(cells[0].sheet === main ? '' : cells[0].sheet);
    },
  };
}
