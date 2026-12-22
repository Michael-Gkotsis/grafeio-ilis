// The free formula as the user presses it, key by key, and back.
//
// Purpose: `toTerm(toks)` = the formula, or the Greek reason and the key where the problem is; `toToks(term)` = the
//   line of keys of a formula, with only the brackets it needs to come back the same.
// Does NOT: check the columns (fit.ts).
// Owner layer: core/tableview/own (pure).
// Why: × and ÷ come before + and −, left to right; «% του συνόλου» and the like take the next number or bracket.
// Covering test: test/tableview-own-tokens.test.ts.
import { termError } from './read';
import type { Sign, Term, Tok } from './types';
import { SIGN_TEXT, SPECIAL_TEXT } from './words';

export type TermResult = { ok: true; f: Term } | { ok: false; error: string; at: number };

/** A problem at one key; thrown inside this file only. */
class Problem extends Error {
  constructor(
    error: string,
    readonly at: number,
  ) {
    super(error);
  }
}

/** The place in a line of keys. */
interface Read {
  toks: Tok[];
  i: number;
}

const level = (op: Sign): number => (op === 'plus' || op === 'minus' ? 1 : 2);

/** The name of the key at `i`, for «Λείπει … μετά το «×»». */
function keyName(t: Tok): string {
  if (t.t === 'sign') return SIGN_TEXT[t.op];
  if (t.t === 'open') return '(';
  return t.t === 'share' || t.t === 'avgAll' || t.t === 'run' || t.t === 'rank' ? SPECIAL_TEXT[t.t] : '';
}

function missing(r: Read): Problem {
  const before = r.toks[r.i - 1];
  const here = r.toks[r.i];
  if (before) return new Problem('Λείπει αριθμός ή στήλη μετά το «' + keyName(before) + '»', r.i - 1);
  return here?.t === 'sign'
    ? new Problem('Λείπει αριθμός ή στήλη πριν από το «' + SIGN_TEXT[here.op] + '»', r.i)
    : new Problem('Υπάρχει «)» χωρίς «(»', r.i);
}

/** A part that holds its own lines of keys; its problem is shown at the part itself. */
function part(toks: Tok[], name: string, at: number): Term {
  try {
    return line(toks);
  } catch (e) {
    throw new Problem(name + ': ' + (e as Problem).message, at);
  }
}

function primary(r: Read): Term {
  const at = r.i;
  const t = r.toks[at];
  if (!t || t.t === 'sign' || t.t === 'close') throw missing(r);
  r.i += 1;
  if (t.t === 'col') return { t: 'col', id: t.id };
  if (t.t === 'num') return { t: 'num', v: t.v };
  if (t.t === 'open') return bracket(r, at);
  if (t.t === 'if') {
    const names = ['«Αν»', '«σύγκριση με»', '«τότε»', '«αλλιώς»'];
    const [a, b, yes, no] = [t.a, t.b, t.yes, t.no].map((l, i) => part(l, names[i], at));
    return { t: 'if', op: t.op, a, b, yes, no };
  }
  if (t.t === 'mean') return { t: 'mean', l: t.l.map((l, i) => part(l, 'Μέσος όρος, ' + (i + 1) + 'ος', at)) };
  if (t.t === 'rank') return { t: 'rank', of: primary(r), dir: t.dir };
  return { t: t.t, of: primary(r) };
}

function bracket(r: Read, at: number): Term {
  if (r.toks[r.i]?.t === 'close') throw new Problem('Η παρένθεση είναι άδεια', at);
  const f = sum(r, 1);
  const end = r.toks[r.i];
  if (!end) throw new Problem('Μια παρένθεση δεν έκλεισε', at);
  if (end.t !== 'close') throw new Problem('Λείπει σημείο (+ − × ÷) πριν από εδώ', r.i);
  r.i += 1;
  return f;
}

/** The signs of at least `min` strength, left to right. */
function sum(r: Read, min: number): Term {
  let a = min > 2 ? primary(r) : sum(r, min + 1);
  for (let t = r.toks[r.i]; t?.t === 'sign' && level(t.op) === min; t = r.toks[r.i]) {
    r.i += 1;
    a = { t: 'op', op: t.op, a, b: sum(r, min + 1) };
  }
  return a;
}

/** A whole line of keys. */
function line(toks: Tok[]): Term {
  if (!toks.length) throw new Problem('Ο τύπος είναι άδειος', 0);
  const r: Read = { toks, i: 0 };
  const f = sum(r, 1);
  const rest = toks[r.i];
  if (rest)
    throw new Problem(rest.t === 'close' ? 'Υπάρχει «)» χωρίς «(»' : 'Λείπει σημείο (+ − × ÷) πριν από εδώ', r.i);
  return f;
}

/** The formula of a line of keys, or why it is not one. */
export function toTerm(toks: Tok[]): TermResult {
  try {
    const f = line(toks);
    const error = termError(f);
    return error ? { ok: false, error, at: 0 } : { ok: true, f };
  } catch (e) {
    if (!(e instanceof Problem)) throw e;
    return { ok: false, error: e.message, at: e.at };
  }
}

const bracketed = (l: Tok[]): Tok[] => [{ t: 'open' }, ...l, { t: 'close' }];

/** A side of a sign: brackets for a weaker sign, and on the right for an equal one (signs go left to right). */
function side(f: Term, parent: Sign, right: boolean): Tok[] {
  if (f.t !== 'op') return toToks(f);
  const need = level(f.op) < level(parent) || (right && level(f.op) === level(parent));
  return need ? bracketed(toToks(f)) : toToks(f);
}

/** The keys of a formula. */
export function toToks(f: Term): Tok[] {
  if (f.t === 'col') return [{ t: 'col', id: f.id }];
  if (f.t === 'num') return [{ t: 'num', v: f.v }];
  if (f.t === 'op') return [...side(f.a, f.op, false), { t: 'sign', op: f.op }, ...side(f.b, f.op, true)];
  if (f.t === 'mean') return [{ t: 'mean', l: f.l.map(toToks) }];
  if (f.t === 'if')
    return [{ t: 'if', op: f.op, a: toToks(f.a), b: toToks(f.b), yes: toToks(f.yes), no: toToks(f.no) }];
  const of = f.of.t === 'op' ? bracketed(toToks(f.of)) : toToks(f.of);
  return [f.t === 'rank' ? { t: 'rank', dir: f.dir } : { t: f.t }, ...of];
}
