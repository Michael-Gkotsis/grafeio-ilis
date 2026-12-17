// The state of the strip of tiles: the row, the press panel and the commands (the editor is in useTileEditor.ts).
//
// Purpose: `useTiles(m, ms)` gives the tiles of the row with what each draws (`tileShown`), their questions (`jobs`, for the
//   queue of the home), the editor (`TilesModel` spreads `EditorModel`) and the press (`pressed`, `view`). Each change is
//   ONE `setTile` command, so ONE undo, and the first one also writes the default row.
// Does NOT: ask the cards' questions (MeasureHome.tsx queues them with these), draw (ui/) or hold the cards (useMeasures.ts).
// Owner layer: renderer/pages/analyses. Why: in a read-only scope (another office, «Όλη η Μονάδα») the row of the copy is shown,
//   with the values of that scope, and no editing is offered (`readOnly`); a press still shows the people.
// Covering test: test/analyses-tiles-screen.test.ts.
import { useEffect, useMemo, useState } from 'react';
import type { MeasureDef, TileDef } from '../../../../core/analytics/defs';
import { measureById } from '../../../../core/analytics/measureUse';
import { smallTiles } from '../../../../core/analytics/tiles';
import { useNav, useScope, useStore } from '../../../shared/model';
import { answersOf, type Job } from './measureAsk';
import { hkaiPressView, isHkaiPress, pressJob, pressView, type PressView } from './tilePress';
import { tileJobs, tileRange, tileShown, type TileShown } from './tileView';
import type { AnalysisModel } from './useAnalysis';
import type { MeasuresModel } from './useMeasures';
import { useTileEditor, type EditorModel } from './useTileEditor';

/** One tile of the row with what it draws. */
export interface TileItem {
  tile: TileDef;
  def: MeasureDef;
  shown: TileShown;
}
/** What `useTiles()` gives. */
export interface TilesModel extends EditorModel {
  items: TileItem[];
  /** The questions of all tiles, for the queue of the home. */
  jobs: Job[];
  readOnly: boolean;
  /** The tile whose press panel is open, or null. */
  pressed: TileItem | null;
  /** A press on a tile: its page, or the people panel. */
  press: (id: string) => void;
  closePress: () => void;
  view: PressView | null;
  openPerson: (key: string) => void;
  /** True while the person card can open (own office only; a soldier, not a cadre member). */
  canOpen: boolean;
  /** The id of the tile in the editor, if any. */
  editingId: string | null;
  openMeasure: (id: string) => void;
}

/** The number a shown value text holds («87,5%» → 87.5), or null. */
const numberOf = (v: string | null): number | null =>
  v == null ? null : parseFloat(v.replace('.', '').replace(',', '.'));

/** The strip for the scope of `m`. */
export function useTiles(m: AnalysisModel, ms: MeasuresModel): TilesModel {
  const { state, run } = useStore();
  const nav = useNav();
  const { today, readOnly } = ms;
  const { all } = useScope();
  const defs = state.anaDefs ?? [];
  const [pressedId, setPressedId] = useState<string | null>(null);
  const { get, ask } = ms.data;
  const items = smallTiles(defs).flatMap((tile): TileItem[] => {
    const def = measureById(tile.measure, defs);
    if (!def) return [];
    return [{ tile, def, shown: tileShown(tile, def, answersOf(def, tileRange(def, today), get)) }];
  });
  const write = async (tiles: TileDef[], note: string) => {
    if (!readOnly) await run({ t: 'setTile', tiles, note });
  };
  const ed = useTileEditor(
    defs,
    items.map((i) => ({ tile: i.tile, def: i.def, title: i.shown.title })),
    write,
    () => setPressedId(null),
  );
  const pressed = items.find((i) => i.tile.id === pressedId) ?? null;
  // a ΗΚΑΙ number is answered from the classification of today (own office, one child office); «Όλη η Μονάδα» has no duties
  const fromHkai = !!pressed && !all && isHkaiPress(pressed.def);
  const hkView = useMemo(
    () => (fromHkai && pressed ? hkaiPressView(pressed.def, state, today) : null),
    [fromHkai, pressed?.def.id, state, today],
  );
  const pj = pressed && !fromHkai ? pressJob(pressed.def, today) : null;
  const pkey = pj?.key ?? '';
  useEffect(() => (pj ? ask([pj], 0) : undefined), [ask, pkey]);
  return {
    ...ed,
    items,
    jobs: items.flatMap((i) => tileJobs(i.def, today, m.all)),
    readOnly,
    pressed,
    press: (id) => {
      const it = items.find((i) => i.tile.id === id);
      if (!it) return;
      if (it.tile.press === 'measure') return ms.openMeasure(it.tile.measure);
      ed.cancel();
      setPressedId(id === pressedId ? null : id);
    },
    closePress: () => setPressedId(null),
    view:
      hkView ??
      (pressed
        ? pressView(pressed.def, pj ? get(pj.key) : undefined, state, numberOf(pressed.shown.value), today)
        : null),
    canOpen: !readOnly,
    openPerson: (key) => {
      if (key.startsWith('p:')) nav.openPerson(+key.slice(2));
    },
    editingId: ed.editor?.draft.id ?? null,
    openMeasure: ms.openMeasure,
  };
}
