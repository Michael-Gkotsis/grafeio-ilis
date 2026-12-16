// The formula of an own field as the user builds it: a row of pressed tokens, and the way to a `Term` and back.
//
// Purpose: pure functions. `Token` (a term chip, a number, an operation, a bracket, «% του…», «Διαφορά από…», «Μέσος όρος»),
//   `tokensToTerm` (the tree, or the reason the row is not a whole formula), `termToTokens` (a saved formula back into a
//   row, to edit it), `tokenText` (the Greek words of one token for the checks) and `pressToken` (adds a token or backspaces).
// Does NOT: run the formula (core/analytics), draw the chips (ui/FormulaBox.tsx) or know the catalogue (fieldTerms.ts).
// Owner layer: renderer/pages/analyses. Why: the user presses; they never type a formula. The row is read with the rules
//   of school arithmetic: brackets first, then × ÷, then + −; «% του…» and «Διαφορά από…» are the loosest, read left to
//   right, and «Μέσος όρος» takes the next term (or the next bracket). `termToTokens` writes only the brackets the tree
//   needs, so a row and its tree give each other back.
// Covering test: test/analyses-own-field.test.ts.
import { MAX_LEAVES, MAX_NODES, MAX_NUM, readTerm } from '../../../../core/analytics/formulaShape';
import type { Term } from '../../../../core/analytics/types';

/** The four plain operations of the keys + − × ÷. */
export type SimpleOp = 'plus' | 'minus' | 'times' | 'div';
/** A leaf of a term (a number from a source) or the days of the period. */
export type Item = Extract<Term, { t: 'leaf' | 'days' }>;
/** One pressed token. */
export type Token =
  | { k: 'item'; item: Item }
  | { k: 'num'; v: number }
  | { k: 'op'; op: SimpleOp }
  | { k: 'open' }
  | { k: 'close' }
  | { k: 'pct' }
  | { k: 'diff' }
  | { k: 'avg' };
/** The tree, or the reason (a Greek sentence) the row is not a whole formula yet. */
export type Parsed = { ok: true; term: Term } | { ok: false; reason: string };

const SIGN: Record<SimpleOp, string> = { plus: '+', minus: '−', times: '×', div: '÷' };
/** The sign or word of a token that is not an item or a number. */
const WORD: Record<'open' | 'close' | 'pct' | 'diff' | 'avg', string> = {
  open: '(',
  close: ')',
  pct: '% του…',
  diff: 'Διαφορά από…',
  avg: 'Μέσος όρος',
};
/** The text of an operation or bracket token, e.g. «−» or «% του…». */
export const signOf = (t: Token): string =>
  t.k === 'op' ? SIGN[t.op] : t.k === 'item' || t.k === 'num' ? '' : WORD[t.k];

class Stop extends Error {}
const stop = (reason: string): never => {
  throw new Stop(reason);
};

/** A cursor over the tokens for the recursive reading. */
class Reader {
  at = 0;
  constructor(readonly tokens: readonly Token[]) {}
  peek(): Token | undefined {
    return this.tokens[this.at];
  }
  next(): Token | undefined {
    return this.tokens[this.at++];
  }
}

const after = (t: Token): string => 'Λείπει ένας αριθμός μετά το «' + signOf(t) + '»';
/** One atom: a term, a number, or a bracket with a whole formula inside. `before` = the token before, for the sentence. */
function atom(r: Reader, before?: Token): Term {
  const t = r.next();
  if (!t) return stop(before ? after(before) : 'Πάτησε ένα στοιχείο για να αρχίσεις.');
  if (t.k === 'item') return t.item;
  if (t.k === 'num') return { t: 'num', v: t.v };
  if (t.k === 'open') {
    if (r.peek()?.k === 'close') return stop('Η παρένθεση είναι άδεια.');
    const inner = top(r, t);
    if (r.next()?.k !== 'close') return stop('Κλείσε την παρένθεση.');
    return inner;
  }
  if (t.k === 'close') return stop('Η παρένθεση «)» δεν έχει ανοιχτή πριν από αυτήν.');
  return stop(
    before
      ? 'Λείπει ένας αριθμός μεταξύ «' + signOf(before) + '» και «' + signOf(t) + '»'
      : 'Λείπει ένας αριθμός πριν το «' + signOf(t) + '»',
  );
}
/** A term, or «Μέσος όρος» of the next term. */
function unary(r: Reader, before?: Token): Term {
  const t = r.peek();
  if (t?.k !== 'avg') return atom(r, before);
  r.next();
  return { t: 'avg', of: unary(r, t) };
}
function product(r: Reader, before?: Token): Term {
  let a = unary(r, before);
  for (let t = r.peek(); t?.k === 'op' && (t.op === 'times' || t.op === 'div'); t = r.peek()) {
    r.next();
    a = { t: 'op', op: t.op, a, b: unary(r, t) };
  }
  return a;
}
function sum(r: Reader, before?: Token): Term {
  let a = product(r, before);
  for (let t = r.peek(); t?.k === 'op' && (t.op === 'plus' || t.op === 'minus'); t = r.peek()) {
    r.next();
    a = { t: 'op', op: t.op, a, b: product(r, t) };
  }
  return a;
}
/** The loosest level: «% του…» and «Διαφορά από…» between sums, left to right. */
function top(r: Reader, before?: Token): Term {
  let a = sum(r, before);
  for (let t = r.peek(); t?.k === 'pct' || t?.k === 'diff'; t = r.peek()) {
    r.next();
    a = { t: 'op', op: t.k === 'pct' ? 'pctOf' : 'diffFrom', a, b: sum(r, t) };
  }
  return a;
}
/** What follows a finished term: only an operation, a «% του…» / «Διαφορά από…» or a close bracket may. */
function rest(r: Reader): string | null {
  const t = r.peek();
  if (!t) return null;
  if (t.k === 'close') return 'Η παρένθεση «)» δεν έχει ανοιχτή πριν από αυτήν.';
  return 'Λείπει μια πράξη (+ − × ÷) πριν από αυτό το στοιχείο.';
}

/**
 * The tree of a row of tokens: brackets first, then × ÷, then + −, then «% του…» / «Διαφορά από…» (left to right);
 * «Μέσος όρος» takes the next term or bracket. The reason when it is not whole: nothing pressed, a sign with no number
 * after it or before it, an open or extra bracket, an empty bracket, two numbers side by side, or a formula too big for
 * the engine (`MAX_LEAVES` sources, `MAX_NODES` parts, |number| ≤ `MAX_NUM`).
 */
export function tokensToTerm(tokens: readonly Token[]): Parsed {
  try {
    const r = new Reader(tokens);
    const term = top(r);
    const bad = rest(r);
    if (bad) return { ok: false, reason: bad };
    if (!readTerm(term)) return { ok: false, reason: tooBig(term) };
    return { ok: true, term };
  } catch (e) {
    if (e instanceof Stop) return { ok: false, reason: e.message };
    throw e;
  }
}
const leafCount = (t: Term): number =>
  t.t === 'leaf' ? 1 : t.t === 'avg' ? leafCount(t.of) : t.t === 'op' ? leafCount(t.a) + leafCount(t.b) : 0;
const nodeCount = (t: Term): number =>
  t.t === 'avg' ? 1 + nodeCount(t.of) : t.t === 'op' ? 1 + nodeCount(t.a) + nodeCount(t.b) : 1;
/** The sentence when the engine reader refuses a whole tree: too many sources, too many parts, or a number too big. */
function tooBig(t: Term): string {
  if (leafCount(t) > MAX_LEAVES) return 'Πολλά στοιχεία: το πολύ ' + MAX_LEAVES + ' από τις πηγές.';
  if (nodeCount(t) > MAX_NODES) return 'Ο τύπος είναι πολύ μεγάλος.';
  return 'Ο τύπος δεν είναι σωστός (ο αριθμός μπορεί να φτάσει μέχρι ' + MAX_NUM + ').';
}

type OpTerm = Extract<Term, { t: 'op' }>;
/** 2 = × ÷, 1 = + −, 0 = «% του…» and «Διαφορά από…» (the loosest). */
const rankOf = (op: OpTerm['op']): number =>
  op === 'times' || op === 'div' ? 2 : op === 'plus' || op === 'minus' ? 1 : 0;
const SIMPLE: Record<'plus' | 'minus' | 'times' | 'div', SimpleOp> = {
  plus: 'plus',
  minus: 'minus',
  times: 'times',
  div: 'div',
};
/** Does a child need brackets inside parent `op`? A lower rank does; the same rank does on the right (the row reads left to right). */
const wrap = (child: Term, parent: OpTerm['op'], right: boolean): boolean =>
  child.t === 'op' && (rankOf(child.op) < rankOf(parent) || (right && rankOf(child.op) === rankOf(parent)));
const bracket = (t: Term, on: boolean): Token[] =>
  on ? [{ k: 'open' }, ...termToTokens(t), { k: 'close' }] : termToTokens(t);

/** The row that reads back as `term`, with only the brackets the tree needs. A saved formula opens in the builder through it. */
export function termToTokens(term: Term): Token[] {
  switch (term.t) {
    case 'leaf':
    case 'days':
      return [{ k: 'item', item: term }];
    case 'num':
      return [{ k: 'num', v: term.v }];
    case 'avg':
      return [{ k: 'avg' }, ...bracket(term.of, term.of.t === 'op')];
    case 'op': {
      const mid: Token =
        term.op === 'pctOf' ? { k: 'pct' } : term.op === 'diffFrom' ? { k: 'diff' } : { k: 'op', op: SIMPLE[term.op] };
      return [...bracket(term.a, wrap(term.a, term.op, false)), mid, ...bracket(term.b, wrap(term.b, term.op, true))];
    }
  }
}

/** The row after a press: ⌫ (`null`) removes the last token, anything else is added at the end. */
export const pressToken = (tokens: readonly Token[], t: Token | null): Token[] =>
  t === null ? tokens.slice(0, -1) : [...tokens, t];
