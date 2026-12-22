// What the window «Δική μου στήλη» holds, and the own column it makes.
//
// Purpose: a draft from a saved column or from a heading, the change of kind, the formula of the draft, its column and
//   why it cannot be saved.
// Does NOT: ask for numbers (useOwnCol.ts) or draw (ui/own/).
// Owner layer: renderer/pages/tableview (pure).
// Why: the six kinds and the free line are two ways to write the same formula tree of the engine.
// Covering test: test/tableview-own-draft.test.ts.
import {
  colsIn,
  MAX_COLS,
  MAX_NAME,
  MAX_OWN_COLS,
  toTerm,
  toToks,
  type OwnCol,
  type Sign,
  type TableDef,
  type Term,
  type Tok,
} from '../../../../core/tableview';
import { upperKey } from '../../../../core/lib/text';
import { type Line, lineOf } from './tokLine';

export type Kind = OwnCol['kind'];

export const KINDS: { id: Kind; label: string }[] = [
  { id: 'sum', label: 'Άθροισμα' },
  { id: 'diff', label: 'Διαφορά' },
  { id: 'div', label: 'Διαίρεση' },
  { id: 'pct', label: 'Ποσοστό' },
  { id: 'mean', label: 'Μέσος όρος' },
  { id: 'free', label: 'Δικός τύπος' },
];

/** The word between the two columns of a kind with two. */
export const BETWEEN = { diff: 'μείον', div: 'διά', pct: 'ως ποσοστό του' } as const;

/** The most columns of «Άθροισμα» and «Μέσος όρος». */
export const MAX_PICKS = 12;

export interface Draft {
  id: string;
  name: string;
  kind: Kind;
  /** The chosen columns of the simple kinds, '' = not chosen yet. */
  picks: string[];
  /** The keys of «Δικός τύπος». */
  line: Line;
  show: OwnCol['show'];
  dec: OwnCol['dec'];
  /** The user chose «Δείξε ως» or the decimals, so a change of kind keeps them. */
  chosen?: boolean;
  end: OwnCol['end'];
  say: string;
}

const LOOK: Record<Kind, Pick<Draft, 'show' | 'dec'>> = {
  sum: { show: 'num', dec: 0 },
  diff: { show: 'num', dec: 0 },
  div: { show: 'num', dec: 2 },
  pct: { show: 'pct', dec: 1 },
  mean: { show: 'num', dec: 1 },
  free: { show: 'num', dec: 1 },
};

const many = (kind: Kind): boolean => kind === 'sum' || kind === 'mean';

/** A draft for a new column; `from` = the column of the heading it was opened from. */
export const newDraft = (id: string, from = ''): Draft => ({
  id,
  name: '',
  kind: 'sum',
  picks: [from, ''],
  line: lineOf([]),
  ...LOOK.sum,
  end: 'same',
  say: '',
});

/** The columns added by a tree of «+» only, else null. */
function added(f: Term): string[] | null {
  if (f.t === 'col') return [f.id];
  if (f.t !== 'op' || f.op !== 'plus') return null;
  const a = added(f.a);
  const b = added(f.b);
  return a && b ? [...a, ...b] : null;
}

const columns = (l: Term[]): string[] | null =>
  l.every((t) => t.t === 'col') ? l.map((t) => (t as { id: string }).id) : null;

/** The columns of a formula as the simple `kind` shows them, or null when that kind cannot show it. */
function picksOf(kind: Kind, f: Term): string[] | null {
  if (kind === 'sum') return added(f);
  if (kind === 'mean') return f.t === 'mean' ? columns(f.l) : null;
  const op: Sign = kind === 'diff' ? 'minus' : 'div';
  return f.t === 'op' && f.op === op ? columns([f.a, f.b]) : null;
}

/** The draft of a saved column; a formula its kind cannot show opens as «Δικός τύπος». */
export function draftOf(col: OwnCol): Draft {
  const picks = col.kind === 'free' ? null : picksOf(col.kind, col.f);
  const kind: Kind = picks ? col.kind : 'free';
  return {
    id: col.id,
    name: col.name,
    kind,
    picks: picks ?? colsIn(col.f).slice(0, MAX_PICKS),
    line: lineOf(kind === 'free' ? toToks(col.f) : []),
    show: col.show,
    dec: col.dec,
    chosen: true,
    end: col.end,
    say: col.say ?? '',
  };
}

/** The picks as the kind counts them: two, or all of them (at least two). */
export function picksFor(d: Pick<Draft, 'kind' | 'picks'>): string[] {
  const list = many(d.kind) ? d.picks : d.picks.slice(0, 2);
  return list.length < 2 ? [...list, ...Array<string>(2 - list.length).fill('')] : list;
}

/** The formula of a simple kind, or null while a column is not chosen. */
function simple(d: Draft): Term | null {
  const picks = picksFor(d);
  if (picks.some((id) => !id)) return null;
  const terms: Term[] = picks.map((id) => ({ t: 'col', id }));
  if (d.kind === 'mean') return { t: 'mean', l: terms };
  const op: Sign = d.kind === 'sum' ? 'plus' : d.kind === 'diff' ? 'minus' : 'div';
  return terms.reduce((a, b) => ({ t: 'op', op, a, b }));
}

export type Formula = { f: Term } | { error: string; at: number } | null;

/** The formula of the draft; null while it is not whole and there is nothing wrong to say. */
export function formulaOf(d: Draft): Formula {
  if (d.kind !== 'free') {
    const f = simple(d);
    return f && { f };
  }
  if (!d.line.toks.length) return null;
  const r = toTerm(d.line.toks);
  return r.ok ? { f: r.f } : { error: r.error, at: r.at };
}

/** Takes the columns a free line names, so the simple kinds keep them. */
const linePicks = (toks: Tok[], old: string[]): string[] => {
  const ids = toks.flatMap((t) => (t.t === 'col' ? [t.id] : []));
  return ids.length ? [...new Set(ids)].slice(0, MAX_PICKS) : old;
};

/** The same draft as another kind: the chosen columns stay, and to «Δικός τύπος» the formula so far goes along. */
export function withKind(d: Draft, kind: Kind): Draft {
  if (kind === d.kind) return d;
  const look = d.chosen ? {} : LOOK[kind];
  if (kind === 'free') {
    const f = simple(d);
    const some = d.picks.filter(Boolean).map((id): Tok => ({ t: 'col', id }));
    return { ...d, ...look, kind, line: lineOf(f ? toToks(f) : some.slice(0, 1)) };
  }
  const picks = d.kind === 'free' ? linePicks(d.line.toks, d.picks) : d.picks;
  return { ...d, ...look, kind, picks };
}

/** The column of the draft, or null while the formula is not whole. */
export function colFromDraft(d: Draft, fallback: string): OwnCol | null {
  const r = formulaOf(d);
  if (!r || !('f' in r)) return null;
  const say = d.say.trim();
  return {
    id: d.id,
    name: d.name.trim().slice(0, MAX_NAME) || fallback,
    kind: d.kind,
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
