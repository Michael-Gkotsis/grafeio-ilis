// biome-ignore-all lint/a11y/useSemanticElements: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/useFocusableInteractive: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/useKeyWithClickEvents: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/noStaticElementInteractions: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// One row of «Συμπλήρωση σε πίνακα…»: the name and a cell for each column, plain text but for the active one.
//
// Purpose: `OwnTableRow`, redrawn only when its own typed cells or its active cell change (an Atom draws this).
// Does NOT: choose which rows exist (shared/ui `VirtualList`).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { type CSSProperties, memo, type ReactNode } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { cx } from '../../../shared/lib/cx';
import { cellView, type TableRow } from '../model/table';

/** Props of `OwnTableRow`. `active` = the column of the active cell (-1 = none) and `editor` = what it draws. */
export interface OwnTableRowProps {
  row: TableRow;
  index: number;
  style: CSSProperties;
  cols: readonly OwnField[];
  typed: Readonly<Record<string, string>> | undefined;
  active: number;
  editor: ReactNode;
  onPick: (r: number, c: number) => void;
}

function Row({ row, index, style, cols, typed, active, editor, onPick }: OwnTableRowProps) {
  return (
    <div className="owtb__row" role="row" style={style}>
      <span className="owtb__name" role="rowheader">
        {row.name}
      </span>
      {cols.map((f, c) => {
        if (c === active)
          return (
            <span className="owtb__cell is-cur" role="gridcell" key={f.id}>
              {editor}
            </span>
          );
        const view = cellView(f, row.ref, typed?.[f.id]);
        return (
          <span
            className={cx('owtb__cell', typed?.[f.id] !== undefined && 'is-typed', view.error && 'is-bad')}
            role="gridcell"
            key={f.id}
            data-r={index}
            data-c={c}
            data-tip={view.error}
            onMouseDown={(e) => {
              // why: the press must not take the focus away from the editor that is about to appear
              e.preventDefault();
              onPick(index, c);
            }}
          >
            {view.text}
          </span>
        );
      })}
    </div>
  );
}

export const OwnTableRow = memo(Row);
