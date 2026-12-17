// The bar above the matrix: «Στα κελιά», «Γραμμές ⇄ Στήλες», «+ Στήλες», «Χρώμα» and «Πίνακας / Μικρά γραφήματα».
//
// Purpose: `MatrixBar` changes the QUESTION through `edit` (the cell choice, the swap, a second group) and the look of the
//   table through `onColour` and `onView`. Without `edit` (a ready analysis) only the look is offered.
// Does NOT: count anything (the engine answers the new question) or draw the table.
// Owner layer: renderer/pages/analyses. Why: mockup c1. A choice that does not fit stays, grey, with its reason (the
//   same rule as «Φαίνεται ως»), so the user sees what exists and why it is off.
// Covering test: test/analyses-screen.test.ts, test/analyses-matrix.test.ts.
import { useMemo } from 'react';
import type { Query } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { useScope, useStore } from '../../../shared/model';
import { Button, Select } from '../../../shared/ui';
import { CELL_CHOICES, cellChoiceOf, cellChoiceOff, swapGroups, withCellChoice } from '../model/matrixChoice';
import { applySplit, splitChoices, type Facts } from '../model/steps';
import { useOwnPerson } from '../model/useOwnPerson';
import type { MatrixLook } from '../model/useMatrixLook';
import { DEFAULT_ROOMS } from '../../../../core/model/rooms';

/** A change of the question (`useAnalysis().setQ`). */
export type EditQuery = (f: (q: Query) => Query) => void;

interface Props {
  q: Query;
  edit?: EditQuery;
  colour: boolean;
  onColour: (on: boolean) => void;
  look: MatrixLook;
  onLook: (l: MatrixLook) => void;
  /** The reason the small charts cannot be drawn, or undefined. */
  smallOff?: string;
}

/** The «+ Στήλες: …» list: the fields of the second split that can be chosen now. */
function ColsPick({ q, edit }: { q: Query; edit: EditQuery }) {
  const { state } = useStore();
  const { all } = useScope();
  const own = useOwnPerson();
  const facts = useMemo<Facts>(
    () => ({ people: state.people, rooms: (state.settings.rooms ?? DEFAULT_ROOMS).n, own }),
    [state, own],
  );
  const rows = splitChoices(q, 1, all !== null, facts).filter((r) => r.key !== '' && !r.off);
  return (
    <Select
      className="ui-select"
      aria-label="Στήλες"
      value=""
      onChange={(e) => e.target.value && edit((x) => applySplit(x, 1, e.target.value, facts.own))}
    >
      <option value="">+ Στήλες: …</option>
      {rows.map((r) => (
        <option key={r.key} value={r.key}>
          {r.label}
        </option>
      ))}
    </Select>
  );
}

/** The bar. */
export function MatrixBar({ q, edit, colour, onColour, look, onLook, smallOff }: Props) {
  const now = cellChoiceOf(q);
  const groups = (q.by ?? []).length;
  return (
    <div className="an__mx-bar">
      {edit && (
        <>
          <span className="an__note">Στα κελιά</span>
          {/* biome-ignore lint/a11y/useSemanticElements: same as the other segmented rows of the screen */}
          <div className="an__seg" role="group" aria-label="Στα κελιά">
            {CELL_CHOICES.map((c) => {
              const off = cellChoiceOff(q, c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={cx('an__seg-btn', c.id === now && 'is-on', off && 'is-off')}
                  aria-pressed={c.id === now}
                  aria-disabled={off ? true : undefined}
                  data-tip={off}
                  onClick={() => !off && edit((x) => withCellChoice(x, c.id))}
                >
                  {c.label}
                  {off ? ' — ' + off : ''}
                </button>
              );
            })}
          </div>
          {groups === 2 && (
            <Button variant="outline" size="sm" onClick={() => edit(swapGroups)}>
              Γραμμές ⇄ Στήλες
            </Button>
          )}
          {groups === 1 && <ColsPick q={q} edit={edit} />}
        </>
      )}
      <button
        type="button"
        className={cx('an__seg-btn', colour && 'is-on')}
        aria-pressed={colour}
        onClick={() => onColour(!colour)}
      >
        Χρώμα
      </button>
      <button
        type="button"
        className={cx('an__seg-btn', look === 'small' && 'is-on', smallOff && 'is-off')}
        aria-pressed={look === 'small'}
        aria-disabled={smallOff ? true : undefined}
        data-tip={smallOff}
        onClick={() => !smallOff && onLook(look === 'small' ? 'table' : 'small')}
      >
        Μικρά γραφήματα{smallOff ? ' — ' + smallOff : ''}
      </button>
    </div>
  );
}
