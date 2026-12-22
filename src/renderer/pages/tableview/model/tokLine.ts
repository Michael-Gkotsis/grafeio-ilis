// The line of keys of a free formula: the keys, the caret and what each press does.
//
// Purpose: insert, take out and move the caret; type a number digit by digit; read a key of the keyboard.
// Does NOT: read the formula (core/tableview/own/tokens.ts) or draw (ui/own/FormulaLine.tsx).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-own-draft.test.ts.
import { fmtNum, MAX_VALUE, SIGN_TEXT, SPECIAL_TEXT, type Sign, type Tok } from '../../../../core/tableview';

/** A line with the place of the caret; `typed` = the digits of the number before the caret while it is typed. */
export interface Line {
  toks: Tok[];
  at: number;
  typed?: string;
}

export const lineOf = (toks: Tok[]): Line => ({ toks, at: toks.length });

/** Puts one key at the caret. */
export const insert = (l: Line, tok: Tok): Line => ({
  toks: [...l.toks.slice(0, l.at), tok, ...l.toks.slice(l.at)],
  at: l.at + 1,
});

/** Writes `tok` over the key before the caret (the part of «Αν» or the direction of «Θέση στη σειρά»). */
export const replaceBefore = (l: Line, tok: Tok): Line => ({
  toks: l.toks.map((t, i) => (i === l.at - 1 ? tok : t)),
  at: l.at,
});

const remove = (l: Line, at: number): Line => ({ toks: l.toks.filter((_, i) => i !== at), at });

/** Takes the part before the caret out; in a typed number only its last digit. */
export function backspace(l: Line): Line {
  if (l.typed && l.typed.length > 1) return typeNumber(l, l.typed.slice(0, -1));
  return l.at > 0 ? remove(l, l.at - 1) : { toks: l.toks, at: l.at };
}

/** Takes the part after the caret out. */
export const del = (l: Line): Line => (l.at < l.toks.length ? remove(l, l.at) : { toks: l.toks, at: l.at });

export const moveTo = (l: Line, at: number): Line => ({
  toks: l.toks,
  at: Math.max(0, Math.min(l.toks.length, at)),
});

/** The number of a text «2,5»; null when it is not one or too big. */
export function numberOf(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^-?\d+\.?\d*$|^-?\.\d+$/.test(clean)) return null;
  const v = Number(clean);
  return Number.isFinite(v) && Math.abs(v) <= MAX_VALUE ? v : null;
}

/** Replaces the typed number before the caret by the number of `text`. */
function typeNumber(l: Line, text: string): Line {
  const v = numberOf(text);
  if (v === null) return l;
  return { ...replaceBefore(l, { t: 'num', v }), typed: text };
}

const SIGN_KEYS = new Map<string, Sign>([
  ['+', 'plus'],
  ['-', 'minus'],
  ['−', 'minus'],
  ['*', 'times'],
  ['×', 'times'],
  ['/', 'div'],
]);

/** A digit or the decimal mark: a new number, or one digit more of the typed one. */
function digit(l: Line, key: string): Line {
  const mark = key === ',' || key === '.';
  if (l.typed !== undefined) {
    if (mark && /[.,]/.test(l.typed)) return l;
    return typeNumber(l, l.typed + (mark ? ',' : key));
  }
  const text = mark ? '0,' : key;
  return { ...insert(l, { t: 'num', v: Number(mark ? 0 : key) }), typed: text };
}

/** What a key of the keyboard does; null when the line does not use it. */
export function onKey(l: Line, key: string): Line | null {
  if (/^\d$/.test(key) || key === ',' || key === '.') return digit(l, key);
  const sign = SIGN_KEYS.get(key);
  if (sign) return insert(l, { t: 'sign', op: sign });
  if (key === '(') return insert(l, { t: 'open' });
  if (key === ')') return insert(l, { t: 'close' });
  if (key === 'ArrowLeft') return moveTo(l, l.at - 1);
  if (key === 'ArrowRight') return moveTo(l, l.at + 1);
  if (key === 'Home') return moveTo(l, 0);
  if (key === 'End') return moveTo(l, l.toks.length);
  if (key === 'Backspace') return backspace(l);
  if (key === 'Delete') return del(l);
  return null;
}

export type Name = (id: string) => string;

/** What a chip says. A part that holds lines says them all. */
export function chipText(t: Tok, name: Name): string {
  const words = (l: Tok[]) => (l.length ? l.map((x) => chipText(x, name)).join(' ') : '…');
  if (t.t === 'col') return name(t.id);
  if (t.t === 'num') return fmtNum(t.v, Number.isInteger(t.v) ? 0 : 2).replace(/(,\d)0$/, '$1');
  if (t.t === 'sign') return SIGN_TEXT[t.op];
  if (t.t === 'open') return '(';
  if (t.t === 'close') return ')';
  if (t.t === 'rank') return t.dir === 'up' ? SPECIAL_TEXT.rankUp : SPECIAL_TEXT.rank;
  if (t.t === 'mean') return 'Μέσος όρος (' + t.l.map(words).join(', ') + ')';
  if (t.t === 'if') {
    return (
      'Αν ' +
      words(t.a) +
      ' ' +
      COMPARE_SIGN[t.op] +
      ' ' +
      words(t.b) +
      ' τότε ' +
      words(t.yes) +
      ' αλλιώς ' +
      words(t.no)
    );
  }
  return SPECIAL_TEXT[t.t];
}

const COMPARE_SIGN = { ge: '≥', gt: '>', le: '≤', lt: '<', eq: '=', ne: '≠' } as const;
