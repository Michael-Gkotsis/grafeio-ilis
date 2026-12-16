// «Τίποτα σε αυτό το σετ» on the screen «Χάρτης…» of the general Excel (PC.5b): the row a set has nothing on.
//
// Purpose: `nothingFor` says, for the selected cell, which service of ANOTHER set sits in that row of the general file when
//   the open set has no cell there; the answer gives a `hide` change for the row, which the export runs on the days when that
//   service has no seats (the days of this set: it does not have the service).
// Does NOT: change the draft (the row change `onOp` of model/useRows.ts does) or look at a file.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the layout of the general file has the rows of every set; a set without that service must not print them empty
//   (`hideIdleRows`, main/shared/forms/cellCopyHide.ts, hides a row of a service that has no seats on the day).
// Covering test: test/pc5b-screen.test.ts.
import type { AppState } from '../../../../core/model/state';
import type { SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { hideFor, otherSets } from '../../../../core/excel-in/cellMapShare';
import { mapServices } from '../../../../core/excel-in/cellMapEdit';
import { refRC } from '../../../../core/excel-in/cellMapShift';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import type { Draft } from './draft';

/**
 * The service (`SvcOpt.value`) to hide the row of `ref` for, or null when the button does not show: not the general file, the
 * open set has a cell in the row, the cell is not a seat of another set, the row is not the row of exactly one other set,
 * or the row is hidden for that service already. Only the sets whose row changes are the same as the draft's count: the rows
 * of the others are other rows.
 */
export function nothingFor(
  state: AppState,
  model: MapScreen | null,
  d: Draft,
  svcs: SvcOpt[],
  ref: string,
): string | null {
  if (!model?.setMarks) return null;
  const ops = JSON.stringify(d.ops || []);
  const others = otherSets(state.settings, model.hash, model.phase, (phase) => mapServices(state, phase)).filter(
    (other) => JSON.stringify(other.map.ops || []) === ops,
  );
  const there = others.some((other) =>
    other.map.slots.some((slot) => slot.t === 'seat' && !slot.sheet && slot.ref === ref),
  );
  if (!there || d.slots.some((slot) => !slot.sheet && slot.ref === ref)) return null;
  const row = refRC(ref).r;
  const svc = hideFor(row, svcs, d.slots, others, (cell) => refRC(cell).r);
  const hidden = (d.ops || []).some((op) => op.t === 'hide' && op.svc === svc && row >= op.r && row < op.r + op.n);
  return svc && !hidden ? svc : null;
}
