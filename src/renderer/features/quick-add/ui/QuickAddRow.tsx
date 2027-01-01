// One row of the quick-add table.
// Purpose: `QuickAddRow` (memo): the cells with their inputs or combos, the row status and the delete button.
// Does NOT: hold state; the dialog owns the rows and passes stable handlers, so only a changed row re-renders.
// Owner layer: renderer/features/quick-add. Why: moved verbatim from screens/quickAdd.ts (`Row`).
// Covering test: test/screens-dialogs-forms.test.ts (quickAdd-QuickAddDialog).
import { memo, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from 'react';
import { upper } from '../../../../core/lib/text';
import type { OwnField } from '../../../../core/model/ownField';
import { typeOf } from '../../../../core/people/ownFields';
import { QA_COLS, isFilled, qaCell, type QaKey, type QaOwnKey, type QaRow } from '../../../../shared/quickAdd';
import { useCapsInput } from '../../../shared/model';
import { cx } from '../../../shared/lib/cx';
import { Combo, Icon, type ComboOpt, type ValueEvent } from '../../../shared/ui';
import { INPUT_MODE, LABEL } from '../model/draft';

/** The suggestion lists of the columns that have one. */
export type QaLists = Partial<Record<QaKey, (string | ComboOpt)[]>>;

/** Props of `QuickAddRow`. */
export interface QuickAddRowProps {
  r: QaRow;
  /** Row number from 0. */
  i: number;
  err: string | null;
  lists: QaLists;
  /** The own fields after the fixed columns (the same array until the fields change, so a row does not redraw). */
  own?: readonly OwnField[];
  onCell: (i: number, k: QaKey | QaOwnKey, v: string) => void;
  onKey: (e: KeyboardEvent<HTMLInputElement>, i: number, c: number) => void;
  onPaste: (e: ClipboardEvent<HTMLInputElement>, i: number, c: number) => void;
  onDel: (i: number) => void;
  /** The last, empty row: no delete button. */
  tail: boolean;
  /** Takes the focus when the dialog opens (the last row). */
  af: boolean;
}

/**
 * Capitals are written by code, not by CSS: `text-transform` would show «2Η» for a typed «2η». The caret goes back to
 * where it was, because a controlled input moves it to the end when the text it shows differs from what was typed.
 */
function capsChange(e: ChangeEvent<HTMLInputElement> | ValueEvent, set: (v: string) => void): void {
  const el = e.target as Partial<HTMLInputElement> & { value: string };
  const at = el.selectionStart;
  set(upper(el.value));
  if (at != null) requestAnimationFrame(() => el.setSelectionRange?.(at, at));
}

// The cells of the own fields, after the fixed columns. Apart, so a row with none does not read the store.
function OwnCells({
  r,
  i,
  own,
  onCell,
  onKey,
  onPaste,
}: Pick<QuickAddRowProps, 'r' | 'i' | 'onCell' | 'onKey' | 'onPaste'> & { own: readonly OwnField[] }) {
  const caps = useCapsInput();
  return own.map((f, j) => {
    const c = QA_COLS.length + j;
    const text = typeOf(f) === 'text';
    return (
      <td key={f.id}>
        <input
          className="qa__in"
          data-r={i}
          data-c={c}
          aria-label={f.name + ', γραμμή ' + (i + 1)}
          autoComplete="off"
          spellCheck={false}
          value={qaCell(r, `of:${f.id}`)}
          onChange={(e) => onCell(i, `of:${f.id}`, text ? caps.text(e) : e.target.value)}
          onKeyDown={(e) => onKey(e, i, c)}
          onPaste={(e) => onPaste(e, i, c)}
        />
      </td>
    );
  });
}

/** lists: the suggestions for rank, Ο/Σ, room and Σ.Ι. */
export const QuickAddRow = memo(function QuickAddRow({
  r,
  i,
  err,
  lists,
  own,
  onCell,
  onKey,
  onPaste,
  onDel,
  tail,
  af,
}: QuickAddRowProps) {
  return (
    <tr className={cx(err && 'is-err', tail && 'is-tail')}>
      <td className="qa__n">{i + 1}</td>
      {QA_COLS.map((k, c) => {
        const common = {
          className: 'qa__in',
          'data-r': i,
          'data-c': c,
          'aria-label': LABEL[k] + ', γραμμή ' + (i + 1),
          'data-autofocus': af && k === 'last' ? '' : undefined,
          inputMode: INPUT_MODE[k],
          autoComplete: 'off',
          spellCheck: false,
          value: upper(r[k]),
          onChange: (e: ChangeEvent<HTMLInputElement> | ValueEvent) => capsChange(e, (v) => onCell(i, k, v)),
          onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => onKey(e, i, c),
          onPaste: (e: ClipboardEvent<HTMLInputElement>) => onPaste(e, i, c),
        };
        const options = lists[k];
        return <td key={k}>{options ? <Combo {...common} options={options} /> : <input {...common} />}</td>;
      })}
      {own?.length ? <OwnCells {...{ r, i, own, onCell, onKey, onPaste }} /> : null}
      <td className="qa__st">
        {err ? (
          <span className="qa__err">{err}</span>
        ) : isFilled(r) ? (
          // biome-ignore lint/a11y/useAriaPropsSupportedByRole: frozen DOM; the tick is read as «εντάξει»
          <span className="qa__ok" aria-label="εντάξει">
            ✓
          </span>
        ) : (
          ''
        )}
      </td>
      <td>
        {!tail && (
          <button
            type="button"
            className="qa__del"
            tabIndex={-1}
            aria-label={'Σβήσε τη γραμμή ' + (i + 1)}
            data-tip="Σβήσε τη γραμμή"
            onClick={() => onDel(i)}
          >
            {Icon.x}
          </button>
        )}
      </td>
    </tr>
  );
});
