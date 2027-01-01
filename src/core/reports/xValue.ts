// The cells of `x:` columns, of combinations and of the rows of «Κενός πίνακας».
//
// Purpose: `rowRef` (whose value a row takes), `xValue`, `comboValue`, `blankValue`.
// Does NOT: count a value (recResolve.ts put it in `ColOpts.xv` for one paper) or know the other fields (fieldValue.ts,
//   which passes itself in, so there is no import cycle).
// Owner layer: core/reports (pure).
// Why: `fieldValue` is over the function-size limit and may not grow.
// Covering tests: test/rec-forms.test.ts, test/report-blank.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { ColOpts, RepKind } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { comboOf, fillFmt } from './combo';
import { COMBO_NO } from './fields';
import { isOwnKey } from './ownCols';
import { blankIdx, type Row, type WhoAt } from './rowTypes';
import { isXKey } from './xKey';

type Cell = string | number | null;
type Value = (s: AppState, kind: RepKind, x: Row, f: string, i: number, d: ISODate, text?: string, o?: ColOpts) => Cell;

/** 'p:12' / 'c:3' of the person of a row of a list. */
export function rowRef(kind: RepKind, x: Row): string {
  if (kind === 'cadre') return 'c:' + x.id;
  const r = x as { id: unknown; pid?: number | null; cid?: string };
  if (r.cid) return 'c:' + r.cid;
  return 'p:' + (kind === 'people' || kind === 'weapon' ? r.id : r.pid);
}

/** The value made for this paper; null = an empty cell. */
export const xValue = (o: ColOpts | undefined, ref: string, f: string): Cell => o?.xv?.of[f]?.v[ref] ?? null;

/** A combination column: `part` gives the value of each of its fields. */
export function comboValue(o: ColOpts | undefined, part: (k: string) => Cell): string | null {
  const c = comboOf(o);
  const vals = c.parts.map((k) => {
    const v = (COMBO_NO.has(k) ? null : part(k)) ?? '';
    // an own number is a number in its own column; inside a text it has the Greek comma
    return typeof v === 'number' && isOwnKey(k) ? String(v).replace('.', ',') : String(v);
  });
  return fillFmt(c.fmt, vals) || null;
}

/** A cell of «Κενός πίνακας»: what the user typed, else the field of the person of the row. */
export function blankValue(
  s: AppState,
  x: Row,
  f: string,
  i: number,
  d: ISODate,
  o: ColOpts | undefined,
  value: Value,
): Cell {
  const m = blankIdx(x, i);
  const typed = m < 0 ? null : upper(String(o?.vals?.[m] ?? '').trim()) || null; // typed cells (ColOpts.vals), in capitals; they always win
  if (typed || f === 'col') return typed;
  // a table of records: a row may have no person, so its `x:` values are kept by the place of the row in the list
  if (o?.xv?.rec && isXKey(f)) return xValue(o, '#' + x.id, f);
  if (o?.xv?.rec && f === 'combo') return comboValue(o, (k) => blankValue(s, x, k, i, d, o, value));
  const w = (x as unknown as { bw?: WhoAt }).bw;
  if (!w) return typed;
  const v = value(s, w.kind, w.x as Row, f, i, d, undefined, o); // the row's person: its field on day d
  if (v == null || v === '') return null;
  // e-mails stay as written
  return typeof v !== 'string' || f === 'email' || f === 'relEmail' ? v : upper(v);
}
