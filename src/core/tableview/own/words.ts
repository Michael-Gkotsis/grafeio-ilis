// A formula in Greek words.
//
// Purpose: `formulaWords` (with the names of the columns) and `workWords` (with the numbers of one row in their place),
//   with brackets only where needed.
// Does NOT: compute anything.
// Owner layer: core/tableview/own (pure).
// Why: «Τι σημαίνει» and the trial of the screen must show the formula the engine computes.
// Covering test: test/tableview-own.test.ts.
import { fmtNum, NONE } from '../fmt';
import type { CellV, ColText } from '../types';
import type { Compare, Sign, Term } from './types';

export const SIGN_TEXT: Record<Sign, string> = { plus: '+', minus: '−', times: '×', div: '÷' };
export const COMPARE_TEXT: Record<Compare, string> = {
  ge: 'τουλάχιστον',
  gt: 'πάνω από',
  le: 'το πολύ',
  lt: 'κάτω από',
  eq: 'ίσο με',
  ne: 'διαφορετικό από',
};
export const SPECIAL_TEXT = {
  share: '% του συνόλου',
  avgAll: 'Μέσος όρος όλων',
  run: 'Τρέχον άθροισμα',
  rank: 'Θέση στη σειρά',
  rankUp: 'Θέση στη σειρά από το μικρότερο',
} as const;

/** A number of a formula with as many decimals as it needs (at most 2); a negative one in brackets. */
function numberText(v: number): string {
  const dec = Number.isInteger(v) ? 0 : Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2;
  const text = fmtNum(v, dec);
  return v < 0 ? '(' + text + ')' : text;
}

const level = (op: Sign): number => (op === 'plus' || op === 'minus' ? 1 : 2);

type Leaf = (id: string) => string;

/** A term as a part of a bigger one: in brackets when its words would otherwise read differently. */
function inner(f: Term, leaf: Leaf): string {
  const text = write(f, leaf);
  return f.t === 'col' || f.t === 'num' || f.t === 'mean' ? text : '(' + text + ')';
}

/** A side of a sign: brackets for a weaker sign, and on the right of − and ÷ for an equal one. */
function side(f: Term, parent: Sign, right: boolean, leaf: Leaf): string {
  if (f.t !== 'op') return inner(f, leaf);
  const mine = level(f.op);
  const need = mine < level(parent) || (right && mine === level(parent) && (parent === 'minus' || parent === 'div'));
  return need ? '(' + write(f, leaf) + ')' : write(f, leaf);
}

function write(f: Term, leaf: Leaf): string {
  if (f.t === 'col') return leaf(f.id);
  if (f.t === 'num') return numberText(f.v);
  if (f.t === 'op') return side(f.a, f.op, false, leaf) + ' ' + SIGN_TEXT[f.op] + ' ' + side(f.b, f.op, true, leaf);
  if (f.t === 'mean') return 'Μέσος όρος (' + f.l.map((t) => write(t, leaf)).join(', ') + ')';
  if (f.t === 'if') {
    const [a, b, yes, no] = [f.a, f.b, f.yes, f.no].map((t) => (t.t === 'op' ? write(t, leaf) : inner(t, leaf)));
    return 'Αν ' + a + ' ' + COMPARE_TEXT[f.op] + ' ' + b + ' τότε ' + yes + ' αλλιώς ' + no;
  }
  const head = f.t === 'rank' && f.dir === 'up' ? SPECIAL_TEXT.rankUp : SPECIAL_TEXT[f.t];
  return head + ': ' + inner(f.of, leaf);
}

/** The formula with the names of the columns. */
export function formulaWords(f: Term, texts: Pick<ColText, 'id' | 'name'>[]): string {
  const names = new Map(texts.map((t) => [t.id, t.name]));
  return write(f, (id) => names.get(id) ?? 'χωρίς όνομα');
}

/**
 * The formula with the numbers of one row in place of the names; a missing one is «—».
 * @param cells - the number of each column in the row, by column id
 */
export function workWords(
  f: Term,
  texts: Pick<ColText, 'id' | 'dec'>[],
  cells: Readonly<Record<string, CellV>>,
): string {
  const dec = new Map(texts.map((t) => [t.id, t.dec]));
  return write(f, (id) => {
    const v = cells[id];
    if (typeof v !== 'number') return NONE;
    const text = fmtNum(v, dec.get(id) ?? 0);
    return v < 0 ? '(' + text + ')' : text;
  });
}
