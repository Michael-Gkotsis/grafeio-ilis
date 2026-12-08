// The file of the unit as a table (left side of the «Στήλες» and «Γραμμές» steps), and the list of all columns or rows.
//
// Purpose: `FileTable` shows the cells of the template with every column (or row) coloured by what the engine knows;
//   `AllList` lists all of them with their state, to pick one.
// Does NOT: change a choice (the parent passes `onSel` only) or read the file.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts).
// Covering test: test/tpl-map-screen.test.ts.
import type { Choices, ModelRes } from '../../../../core/excel-in/tplMap';
import { cx } from '../../../shared/lib/cx';
import { Badge } from '../../../shared/ui';
import { colNow, rowNow, type Now, type Step } from '../model/tplNow';

/** Props of `FileTable`. `sel` is the selected column or row number; `step` says which of the two is selectable. */
export interface FileTableProps {
  model: ModelRes;
  ch: Choices;
  step: Step;
  sel: number | undefined;
  onSel: (n: number) => void;
}

/** The table of the file: the header cells of the columns, the labels of the rows, and the text of every cell. */
export function FileTable({ model, ch, step, sel, onSel }: FileTableProps) {
  const rowLabel = (k: string) => model.rowOptions.find((o) => o.value === k)?.label || k;
  const colsNow = model.cols.map((c) => colNow(c, ch));
  const rowsNow = model.rows.map((r) => rowNow(r, ch, rowLabel));
  const isCols = step === 'cols';
  return (
    <div className="tm__scroll">
      <table className="tm__tbl">
        <thead>
          <tr>
            <th scope="col" className="tm__corner">
              ΓΡΑΜΜΗ
            </th>
            {model.cols.map((c, i) => (
              <th
                key={c.c}
                scope="col"
                className={cx('tm__h', 'tm-' + colsNow[i].state, isCols && sel === c.c && 'is-sel')}
              >
                {isCols ? (
                  <button type="button" onClick={() => onSel(c.c)} aria-label={'Στήλη ' + c.ref + ': ' + c.text}>
                    <b>{c.ref}</b> {c.text}
                  </button>
                ) : (
                  <span>
                    <b>{c.ref}</b> {c.text}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((r, i) => (
            <tr key={r.r}>
              <th
                scope="row"
                className={cx('tm__rl', !isCols && 'tm-' + rowsNow[i].state, !isCols && sel === r.r && 'is-sel')}
              >
                {!isCols ? (
                  <button type="button" onClick={() => onSel(r.r)} aria-label={'Γραμμή ' + r.ref + ': ' + r.text}>
                    {r.text}
                  </button>
                ) : (
                  <span>{r.text}</span>
                )}
              </th>
              {model.cols.map((c, j) => (
                <td key={c.c} className={cx(isCols && sel === c.c && 'is-selcol')}>
                  {model.cells[i]?.[j] || ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One line of `AllList`. */
export interface ListItem {
  id: number;
  name: string;
  now: Now;
}

/** The list of all columns (or rows) with their state; a click selects one. */
export function AllList({
  title,
  items,
  sel,
  onSel,
}: {
  title: string;
  items: ListItem[];
  sel: number | undefined;
  onSel: (n: number) => void;
}) {
  return (
    <section className="ui-card tm__all">
      <div className="ui-card__head">
        <h2>{title}</h2>
      </div>
      <ul className="tm__list">
        {items.map((x) => (
          <li key={x.id} className={cx(sel === x.id && 'is-sel')}>
            <button type="button" onClick={() => onSel(x.id)}>
              <span className="tm__list-name">{x.name}</span>
              <Badge tone={x.now.badge.tone}>{x.now.badge.label}</Badge>
              {x.now.to && <span className="tm__list-to">→ {x.now.to}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
