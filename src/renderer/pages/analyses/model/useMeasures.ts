// The state of «Τα μεγέθη μου» and of the page of one measure: period, followed list, the open measure, the commands.
//
// Purpose: `useMeasures(m)` reads the route params `anaSpan` (period), `anaM` (the open measure), `anaShow` ('n' = numbers
//   instead of «% της δύναμης») and `anaCmp` ('none' = no compare line), the followed list (`followed` of core/analytics/follow.ts,
//   the default set until the user changes something) and runs the changes: star, move, limit; each is ONE `setFollow`
//   command, so ONE undo, and the first one also writes the default set.
// Does NOT: ask the worker (useMeasureData.ts), draw (ui/) or hold the question of the editor (useAnalysis.ts).
// Owner layer: renderer/pages/analyses. Why: the params are nothing saved; in a read-only scope (another office, «Όλη η
//   Μονάδα») the followed list of the copy is shown and no command is offered (`readOnly`).
// Covering test: test/analyses-home-screen.test.ts.
import { useMemo } from 'react';
import type { MeasureDef, TileDef } from '../../../../core/analytics/defs';
import { followed, moveFollow, setLimit, tileOf, toggleFollow } from '../../../../core/analytics/follow';
import { MEASURES } from '../../../../core/analytics/measureCat';
import { measureById } from '../../../../core/analytics/measureUse';
import { spanRange, type QSpan } from '../../../../core/analytics/questions';
import type { DayRange } from '../../../../core/analytics/types';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { limitSide, spanOf } from './measureView';
import type { AnalysisModel } from './useAnalysis';
import { useMeasureData, type MeasureData } from './useMeasureData';

/** What `useMeasures()` gives. */
export interface MeasuresModel {
  span: QSpan;
  setSpan: (s: QSpan) => void;
  range: DayRange;
  /** The measures followed, in order, with their tile (the limit is on it). */
  cards: { def: MeasureDef; tile: TileDef }[];
  /** The measure of the open page, or null on the home. */
  open: MeasureDef | null;
  openMeasure: (id: string) => void;
  closeMeasure: () => void;
  /** 'pct' = the «% της δύναμης» view of a measure that has one (the default), 'n' = the numbers. */
  asNumbers: boolean;
  setAsNumbers: (b: boolean) => void;
  compare: boolean;
  setCompare: (b: boolean) => void;
  isFollowed: (id: string) => boolean;
  tileOf: (id: string) => TileDef | undefined;
  readOnly: boolean;
  toggle: (def: MeasureDef) => Promise<void>;
  move: (def: MeasureDef, dir: 'up' | 'down') => Promise<void>;
  /** Sets the limit of a followed measure (`undefined` = no limit). */
  limit: (def: MeasureDef, value: number | undefined) => Promise<void>;
  data: MeasureData;
  today: string;
}

/** The measure with the limit of its tile (only a followed measure keeps a limit; an own measure may carry one itself). */
const withLimit = (def: MeasureDef, tile: TileDef | undefined): MeasureDef =>
  tile?.limit ? { ...def, limit: tile.limit } : def;

/** The home and the page for the scope of `m`. */
export function useMeasures(m: AnalysisModel): MeasuresModel {
  const { state, today, run } = useStore();
  const nav = useNav();
  const readOnly = useReadOnly();
  const data = useMeasureData(m.scope);
  const defs = state.anaDefs ?? [];
  const span = spanOf(nav.params.anaSpan);
  const range = useMemo(() => spanRange(span, today), [span, today]);
  const cards = followed(defs).flatMap((tile) => {
    const def = measureById(tile.measure, defs);
    return def ? [{ def: withLimit(def, tile), tile }] : [];
  });
  const openId = nav.params.anaM;
  const found = openId ? (measureById(openId, defs) ?? MEASURES.find((x) => x.id === openId)) : undefined;
  const open = found ? withLimit(found, tileOf(defs, found.id)) : null;
  const write = async (tiles: TileDef[], note: string) => {
    if (!readOnly) await run({ t: 'setFollow', tiles, note });
  };
  return {
    span,
    setSpan: (s) => nav.set({ anaSpan: s === 'month' ? undefined : s }),
    range,
    cards,
    open,
    openMeasure: (id) => nav.set({ anaM: id }),
    closeMeasure: () => nav.set({ anaM: undefined }),
    asNumbers: nav.params.anaShow === 'n',
    setAsNumbers: (b) => nav.set({ anaShow: b ? 'n' : undefined }),
    compare: nav.params.anaCmp !== 'none',
    setCompare: (b) => nav.set({ anaCmp: b ? undefined : 'none' }),
    isFollowed: (id) => cards.some((c) => c.def.id === id),
    tileOf: (id) => tileOf(defs, id),
    readOnly,
    toggle: (def) =>
      write(
        toggleFollow(defs, def.id),
        (cards.some((c) => c.def.id === def.id) ? 'Δεν παρακολουθείς πια: ' : 'Παρακολούθηση: ') + def.name,
      ),
    move: (def, dir) => write(moveFollow(defs, def.id, dir), 'Μετακίνηση μεγέθους: ' + def.name),
    limit: (def, value) =>
      write(
        setLimit(defs, def.id, value == null ? undefined : { value, side: def.limit?.side ?? limitSide(def.good) }),
        (value == null ? 'Χωρίς όριο: ' : 'Όριο: ') + def.name,
      ),
    data,
    today,
  };
}
