// What the window «Δική μου γραμμή» holds, and the own row it makes.
//
// Purpose: a draft from a saved row, the change of kind, the formula of the draft, its row and why it cannot be saved.
// Does NOT: ask for numbers (useOwnRow.ts) or draw (ui/own/).
// Owner layer: renderer/pages/tableview (pure).
// Why: as for an own column, the five kinds and the free line are two ways to write the same formula tree.
// Covering test: test/tableview-own-row-screen.test.ts.
import {
  colsIn,
  MAX_NAME,
  MAX_OWN_ROWS,
  toTerm,
  toToks,
  type OwnRow,
  type OwnRowKind,
  type TableDef,
  type Term,
  type Tok,
} from '../../../../core/tableview';
import { upperKey } from '../../../../core/lib/text';
import type { Formula } from './ownDraft';
import { type Line, lineOf } from './tokLine';

export const ROW_KINDS: { id: OwnRowKind; label: string }[] = [
  { id: 'sum', label: 'Άθροισμα' },
  { id: 'mean', label: 'Μέσος όρος' },
  { id: 'diff', label: 'Διαφορά' },
  { id: 'pct', label: 'Ποσοστό' },
  { id: 'max', label: 'Μεγαλύτερο' },
  { id: 'free', label: 'Δικός τύπος' },
];

export interface RowDraft {
  id: string;
  name: string;
  kind: OwnRowKind;
  /** The keys of the chosen rows, in the order they were chosen; '' = not chosen yet. */
  picks: string[];
  /** The keys of «Δικός τύπος». */
  line: Line;
  say: string;
}

/** True for the kinds that take exactly a first and a second row. */
export const takesTwo = (kind: OwnRowKind): kind is 'diff' | 'pct' => kind === 'diff' || kind === 'pct';

export const newRowDraft = (id: string): RowDraft => ({
  id,
  name: '',
  kind: 'sum',
  picks: [],
  line: lineOf([]),
  say: '',
});

/** The draft of a saved row. */
export const draftOfRow = (row: OwnRow): RowDraft => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  picks: colsIn(row.f),
  line: lineOf(row.kind === 'free' ? toToks(row.f) : []),
  say: row.say ?? '',
});

/** The formula of a kind with ticks or two lists, or null while the rows are not chosen. */
function simple(d: RowDraft): Term | null {
  const keys = takesTwo(d.kind) ? d.picks.slice(0, 2) : d.picks.filter(Boolean);
  if (keys.length < 2 || keys.some((k) => !k)) return null;
  const terms: Term[] = keys.map((id) => ({ t: 'col', id }));
  if (d.kind === 'mean' || d.kind === 'max') return { t: 'mean', l: terms };
  const op = d.kind === 'sum' ? 'plus' : d.kind === 'diff' ? 'minus' : 'div';
  return terms.reduce((a, b) => ({ t: 'op', op, a, b }));
}

/** The formula of the draft; null while it is not whole and there is nothing wrong to say. */
export function rowFormula(d: RowDraft): Formula {
  if (d.kind !== 'free') {
    const f = simple(d);
    return f && { f };
  }
  if (!d.line.toks.length) return null;
  const r = toTerm(d.line.toks);
  return r.ok ? { f: r.f } : { error: r.error, at: r.at };
}

/** The rows a free line names, so the other kinds keep them. */
const linePicks = (toks: Tok[], old: string[]): string[] => {
  const ids = toks.flatMap((t) => (t.t === 'col' ? [t.id] : []));
  return ids.length ? [...new Set(ids)] : old;
};

/** The same draft as another kind: the chosen rows stay, and to «Δικός τύπος» the formula so far goes along. */
export function withRowKind(d: RowDraft, kind: OwnRowKind): RowDraft {
  if (kind === d.kind) return d;
  if (kind === 'free') {
    const f = simple(d);
    const some = d.picks.filter(Boolean).map((id): Tok => ({ t: 'col', id }));
    return { ...d, kind, line: lineOf(f ? toToks(f) : some.slice(0, 1)) };
  }
  const picks = d.kind === 'free' ? linePicks(d.line.toks, d.picks) : d.picks.filter(Boolean);
  return { ...d, kind, picks };
}

/** The row of the draft, or null while the formula is not whole. */
export function rowFromDraft(d: RowDraft, fallback: string): OwnRow | null {
  const r = rowFormula(d);
  if (!r || !('f' in r)) return null;
  const say = d.say.trim();
  return {
    id: d.id,
    name: d.name.trim().slice(0, MAX_NAME) || fallback,
    kind: d.kind,
    f: r.f,
    ...(say ? { say } : {}),
  };
}

/**
 * Why the name cannot be kept, or ''.
 * @param others - the names of the other own rows
 * @param word - «γραμμή», or «στήλη» in a turned table
 */
export function rowNameProblem(name: string, others: readonly string[], word: string): string {
  const n = name.trim();
  if (!n) return 'Γράψε όνομα';
  if (n.length > MAX_NAME) return 'Το όνομα είναι ως ' + MAX_NAME + ' γράμματα';
  return others.some((o) => upperKey(o) === upperKey(n)) ? 'Υπάρχει ήδη ' + word + ' με αυτό το όνομα' : '';
}

/** Why a new row has no room, or ''. A saved one always has. */
export function rowRoomProblem(def: TableDef, id: string): string {
  if (def.ownRows?.some((r) => r.id === id)) return '';
  if ((def.ownRows?.length ?? 0) < MAX_OWN_ROWS) return '';
  return 'Ως ' + MAX_OWN_ROWS + (def.turned ? ' δικές σου στήλες' : ' δικές σου γραμμές');
}
