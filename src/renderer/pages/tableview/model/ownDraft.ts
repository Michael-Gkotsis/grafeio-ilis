// What the panel «Δικός μου υπολογισμός» holds, and the own column it makes.
//
// Purpose: a draft from a saved column or from a heading, its changes, the formula of the draft, its column and why it
//   cannot be saved.
// Does NOT: ask for numbers (useOwnCol.ts) or draw (ui/own/).
// Owner layer: renderer/pages/tableview (pure).
// Why: the lines (paper.ts) and the line of keys are two ways to write the same formula tree of the engine.
// Covering test: test/tableview-own-draft.test.ts.
import {
  colsIn,
  MAX_COLS,
  MAX_NAME,
  MAX_OWN_COLS,
  toTerm,
  toToks,
  type OwnCol,
  type TableDef,
  type Term,
  type Tok,
} from '../../../../core/tableview';
import { upperKey } from '../../../../core/lib/text';
import { emptyRow, formulaOfRows, kindOfRows, MAX_PICKS, type PaperRow, rowsOf } from './paper';
import { type Line, lineOf } from './tokLine';

export interface Draft {
  id: string;
  name: string;
  /** Lines one under the other, or the line of keys for a formula they cannot show. */
  mode: 'paper' | 'keys';
  rows: PaperRow[];
  /** The keys of the line of keys. */
  line: Line;
  show: OwnCol['show'];
  dec: OwnCol['dec'];
  /** The user chose «Δείξε ως» or the decimals, so a change of the lines keeps them. */
  chosen?: boolean;
  end: OwnCol['end'];
  say: string;
}

/** A draft for a new column; `from` = the column of the heading it was opened from. */
export const newDraft = (id: string, from = ''): Draft => ({
  id,
  name: '',
  mode: 'paper',
  rows: [emptyRow('plus', from), emptyRow()],
  line: lineOf([]),
  show: 'num',
  dec: 0,
  end: 'same',
  say: '',
});

/** The draft of a saved column; a formula the lines cannot show opens in the line of keys. */
export function draftOf(col: OwnCol): Draft {
  const rows = rowsOf(col.f);
  return {
    id: col.id,
    name: col.name,
    mode: rows ? 'paper' : 'keys',
    rows:
      rows ??
      colsIn(col.f)
        .slice(0, MAX_PICKS)
        .map((id) => emptyRow('plus', id)),
    line: lineOf(rows ? [] : toToks(col.f)),
    show: col.show,
    dec: col.dec,
    chosen: true,
    end: col.end,
    say: col.say ?? '',
  };
}

/** The decimals a calculation starts with: a percentage one, a division two. */
function decOf(d: Draft, show: OwnCol['show']): OwnCol['dec'] {
  if (show === 'pct' || d.mode === 'keys') return 1;
  return d.rows.slice(1).some((r) => r.op === 'div') ? 2 : 0;
}

/** The draft with a change; until the user chooses them, the decimals follow the calculation. */
export function changeDraft(d: Draft, next: Partial<Draft>): Draft {
  const out = { ...d, ...next };
  if (next.dec !== undefined) return { ...out, chosen: true };
  return out.chosen ? out : { ...out, dec: decOf(out, out.show) };
}

/** The same draft in the line of keys, with what the lines say so far. */
export function toKeys(d: Draft): Draft {
  const f = formulaOfRows(d.rows);
  const some = d.rows.filter((r) => r.num === null && r.col).map((r): Tok => ({ t: 'col', id: r.col }));
  return changeDraft(d, { mode: 'keys', line: lineOf(f ? toToks(f) : some.slice(0, 1)) });
}

/** The columns the draft names, also while it is not whole. */
export const draftCols = (d: Draft): string[] =>
  d.mode === 'paper'
    ? d.rows.flatMap((r) => (r.num === null && r.col ? [r.col] : []))
    : d.line.toks.flatMap((t) => (t.t === 'col' ? [t.id] : []));

export type Formula = { f: Term } | { error: string; at: number } | null;

/** The formula of the draft; null while it is not whole and there is nothing wrong to say. */
export function formulaOf(d: Draft): Formula {
  if (d.mode === 'paper') {
    const f = formulaOfRows(d.rows);
    return f && { f };
  }
  if (!d.line.toks.length) return null;
  const r = toTerm(d.line.toks);
  return r.ok ? { f: r.f } : { error: r.error, at: r.at };
}

/** The column of the draft, or null while the formula is not whole. */
export function colFromDraft(d: Draft, fallback: string): OwnCol | null {
  const r = formulaOf(d);
  if (!r || !('f' in r)) return null;
  const say = d.say.trim();
  return {
    id: d.id,
    name: d.name.trim().slice(0, MAX_NAME) || fallback,
    kind: d.mode === 'paper' ? kindOfRows(d.rows, d.show) : 'free',
    f: r.f,
    show: d.show,
    dec: d.dec,
    end: d.end,
    ...(say ? { say } : {}),
  };
}

/**
 * Why the name cannot be kept, or ''.
 * @param others - the names of the other columns of the table
 */
export function nameProblem(name: string, others: readonly string[]): string {
  const n = name.trim();
  if (!n) return 'Γράψε όνομα';
  if (n.length > MAX_NAME) return 'Το όνομα είναι ως ' + MAX_NAME + ' γράμματα';
  return others.some((o) => upperKey(o) === upperKey(n)) ? 'Υπάρχει ήδη στήλη με αυτό το όνομα' : '';
}

/** Why a new column has no room in the table, or ''. A saved one always has. */
export function roomProblem(def: TableDef, id: string): string {
  if (def.own?.some((c) => c.id === id)) return '';
  if ((def.own?.length ?? 0) >= MAX_OWN_COLS) return 'Ως ' + MAX_OWN_COLS + ' δικές σου στήλες';
  return def.cols.length >= MAX_COLS ? 'Ως ' + MAX_COLS + ' στήλες' : '';
}
