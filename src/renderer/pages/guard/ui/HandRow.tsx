// One row of the «Υπηρεσίες του μήνα με το χέρι» grid: the name, one number field per duty, ΣΚ/αργία and the total.
// Purpose: `HandRow` (memo per row).
// Does NOT: save (model/useDutyHand.ts) or decide the values (model/handView.ts).
// Owner layer: renderer/pages/guard. Why: port of main #420. Speed on the Atom (150+ rows × ~9 fields): the fields are
//   not controlled by React (defaultValue), the draft stays in a ref, and a key press draws again only the total of its
//   own row, never the whole grid.
// Covering test: test/duty-hand.test.ts.
import { memo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { RkName } from '../../../entities/person';
import { Badge } from '../../../shared/ui';
import {
  cellId,
  HOL,
  handNum,
  initialOf,
  minOf,
  type HandCol,
  type HandDraft,
  type HandRowData,
} from '../model/handView';

/** Props of {@link HandRow}. */
export interface HandRowProps {
  r: HandRowData;
  /** Row number among the rows shown (for the arrow keys). */
  ri: number;
  cols: HandCol[];
  draft: HandDraft;
  /** A cell changed: its id and the text typed. */
  onEdit: (id: string, t: string) => void;
  /** «Στελέχη» is closed: no mark beside a cadre member who holds duties. */
  noCadre?: boolean;
}

/**
 * The number of 100px columns of the head and of every row (one per duty + ΣΚ/αργία), as the CSS variable
 * `--hand-n` that dutyHand.css reads; the name and the total have their own width.
 */
export const handGrid = (n: number) => ({ '--hand-n': n + 1 }) as CSSProperties;

// A value below what the app has: the field says why and turns yellow.
function markMin(el: HTMLInputElement, n: number, app: number) {
  if (n < app) {
    el.setAttribute('data-tip', 'Η εφαρμογή έχει ήδη ' + app + '· για λιγότερες, σβήσε μέρες στο ημερολόγιο');
    el.classList.add('is-min');
  } else {
    el.removeAttribute('data-tip');
    el.classList.remove('is-min');
  }
}

// Enter/↓ down, ↑ up, → right (end of row: next row), ← left; Del/Backspace on a selected value empties the field.
function moveKey(e: KeyboardEvent<HTMLInputElement>, ri: number, ci: number, w: number) {
  const el = e.currentTarget;
  const box = el.closest('.hand') as HTMLElement | null;
  if (!box) return;
  const at = (r2: number, c2: number) =>
    box.querySelector('input[data-r="' + r2 + '"][data-c="' + c2 + '"]') as HTMLInputElement | null;
  const k = e.key;
  let t: HTMLInputElement | null | undefined;
  if (k === 'Enter' || k === 'ArrowDown') t = at(ri + 1, ci);
  else if (k === 'ArrowUp') t = at(ri - 1, ci);
  else if (k === 'ArrowRight') t = at(ri, ci + 1) || at(ri + 1, 0);
  else if (k === 'ArrowLeft') t = at(ri, ci - 1) || (ri > 0 ? at(ri - 1, w - 1) : null);
  else if ((k === 'Delete' || k === 'Backspace') && el.selectionStart === 0 && el.selectionEnd === el.value.length) {
    e.preventDefault();
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  } else return;
  e.preventDefault();
  if (t) t.focus();
}

/** One row; draws again only itself when one of its fields changes. */
export const HandRow = memo(function HandRow({ r, ri, cols, draft, onEdit, noCadre }: HandRowProps) {
  const [, tick] = useState(0);
  const cur = (key: string) => {
    const d = draft.get(cellId(r.p.id, key));
    return Math.max(d === undefined ? initialOf(r, key) : handNum(d), minOf(r, key));
  };
  const total = cols.reduce((n, c) => n + cur(c.key), 0);
  const cell = (key: string, ci: number, hol?: boolean) => {
    const id = cellId(r.p.id, key);
    const d = draft.get(id);
    const v = d === undefined ? initialOf(r, key) : handNum(d);
    const app = minOf(r, key);
    return (
      <span key={key} className="hand__c">
        <input
          className="ui-input hand__in"
          inputMode="numeric"
          maxLength={2}
          placeholder="0"
          autoComplete="off"
          data-r={ri}
          data-c={ci}
          aria-label={r.p.last + ' ' + (hol ? 'ΣΚ/αργία' : cols[ci].label)}
          defaultValue={v ? String(v) : ''}
          onFocus={(e) => e.target.select()}
          onInput={(e) => {
            const el = e.currentTarget;
            const t = el.value.replace(/\D/g, '').slice(0, 2);
            if (t !== el.value) el.value = t;
            draft.set(id, t);
            markMin(el, handNum(t), app);
            onEdit(id, t);
            tick((n) => n + 1);
          }}
          onBlur={(e) => {
            const el = e.currentTarget;
            if (el.value && handNum(el.value) < app) {
              el.value = String(app);
              draft.set(id, String(app));
              tick((x) => x + 1);
            }
            markMin(el, handNum(el.value), app);
          }}
          onKeyDown={(e) => moveKey(e, ri, ci, cols.length + 1)}
        />
        {app > 0 && (
          <small className="hand__app" data-tip="Όσες έχει ήδη η εφαρμογή αυτόν τον μήνα, με ημερομηνία">
            εφ. {app}
          </small>
        )}
      </span>
    );
  };
  return (
    <div className="hand__row" style={handGrid(cols.length)}>
      <span className="hand__name">
        <RkName p={r.p} />
        {r.p.cid && !noCadre && <Badge tone="info">στέλεχος</Badge>}
      </span>
      {cols.map((c, i) => cell(c.key, i))}
      {cell(HOL, cols.length, true)}
      <span className="num hand__tot">{total}</span>
    </div>
  );
});
