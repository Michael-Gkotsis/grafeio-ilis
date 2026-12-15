// The words of an own formula, in one Greek sentence.
//
// Purpose: `termWords` («πλήθος (Υπηρεσίες), διά (οι μέρες της περιόδου μείον …), επί 10»), `termSources` (the labels of the
//   sources a formula reads), `combinesText` («Συνδυάζει Υπηρεσίες και Καταστάσεις»).
// Does NOT: check a formula (formulaCheck.ts) or know the fields of a source: the caller gives the label of a field.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the screen, the title of a chart and the name a kept analysis gets must say the same words. A leaf is the
//   measure and the source in brackets, so a count of «Υπηρεσίες» and a sum of «Μέρες» of «Καταστάσεις» read the same
//   way whatever the gender of the source label. A chain of calculations reads with commas; a bracket only where the
//   tree needs it (a lower rank inside a higher, a right-hand operation, a phrase like «ως ποσοστό του»).
// Covering test: test/analytics-formula.test.ts.
import { dmy } from '../lib/dates';
import { SOURCES } from './sources';
import type { Filter, SourceId, Term, Val } from './types';

type Op = Extract<Term, { t: 'op' }>['op'];
/** The Greek word of each base measure, as in the sentence «πλήθος», «άθροισμα «Μέρες»». */
const MEASURE_WORDS: Record<string, string> = {
  count: 'πλήθος',
  distinct: 'διαφορετικά',
  sum: 'άθροισμα',
  mean: 'μέσος όρος',
  min: 'ελάχιστο',
  max: 'μέγιστο',
  median: 'διάμεσος',
};
const OP_WORDS: Record<Op, string> = {
  plus: 'συν',
  minus: 'μείον',
  times: 'επί',
  div: 'διά',
  pctOf: 'ως ποσοστό του',
  diffFrom: 'μείον (διαφορά από)',
};
/** Rank of an operation: 2 = times, div; 1 = plus, minus; 0 = a phrase (pctOf, diffFrom) that always takes brackets inside another. */
const RANK: Record<Op, number> = { times: 2, div: 2, plus: 1, minus: 1, pctOf: 0, diffFrom: 0 };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** How a field is named: the label of key `key` of source `source`; an unknown key reads as it is. */
export type FieldLabel = (source: SourceId, key: string) => string;

/** A number as Greek text: a decimal comma, no trailing zeros. */
const numText = (v: number): string => String(v).replace('.', ',');
const val = (v: Val | number | string): string =>
  typeof v === 'boolean' ? (v ? 'ναι' : 'όχι') : typeof v === 'string' && ISO.test(v) ? dmy(v) : String(v ?? '');
/** «Σ.Ι.: Ι1», «Σ.Ι.: όχι Ι1», «Μήνες θητείας: τουλάχιστον 3». */
function filterWords(f: Filter, label: string): string {
  const head = label + ': ';
  switch (f.op) {
    case 'is':
      return head + val(f.value);
    case 'isNot':
      return head + 'όχι ' + val(f.value);
    case 'oneOf':
      return head + f.values.map(val).join(', ');
    case 'noneOf':
      return head + 'όχι ' + f.values.map(val).join(', ');
    case 'atLeast':
      return head + 'τουλάχιστον ' + val(f.value);
    case 'atMost':
      return head + 'το πολύ ' + val(f.value);
    case 'between':
      return head + 'από ' + val(f.lo) + ' ως ' + val(f.hi);
    default:
      return head + f.text;
  }
}
function leafWords(t: Extract<Term, { t: 'leaf' }>, name: FieldLabel): string {
  const m = t.measure;
  const what = MEASURE_WORDS[m.kind] + (m.kind === 'count' ? '' : ' «' + name(t.source, m.field) + '»');
  const only = (t.only || []).map((f) => filterWords(f, name(t.source, f.field)));
  return what + ' (' + [SOURCES[t.source].label, ...(only.length ? ['μόνο ' + only.join(', ')] : [])].join(', ') + ')';
}
const needsBrackets = (child: Term, parent: Op, isRight: boolean): boolean => {
  if (child.t !== 'op') return false;
  if (RANK[child.op] === 0 || RANK[parent] === 0) return true;
  return RANK[child.op] < RANK[parent] || (isRight && RANK[child.op] === RANK[parent]);
};
function words(t: Term, name: FieldLabel): string {
  switch (t.t) {
    case 'leaf':
      return leafWords(t, name);
    case 'days':
      return 'οι μέρες της περιόδου';
    case 'num':
      return numText(t.v);
    case 'avg':
      return 'ο μέσος όρος (' + words(t.of, name) + ')';
    case 'op': {
      const side = (x: Term, right: boolean): string =>
        needsBrackets(x, t.op, right) ? '(' + words(x, name) + ')' : words(x, name);
      if (t.op === 'diffFrom') return 'η διαφορά του ' + side(t.a, false) + ' από το ' + side(t.b, true);
      return side(t.a, false) + ', ' + OP_WORDS[t.op] + ' ' + side(t.b, true);
    }
  }
}
/**
 * The words of a term in one sentence; `fieldLabel` gives the label of a field of a source (the caller owns the labels;
 * `defaultLabel` is the one of the sources).
 * @see test/analytics-formula.test.ts
 */
export const termWords = (term: Term, fieldLabel: FieldLabel = defaultLabel): string => words(term, fieldLabel);
/** The label of a field from the sources; an unknown key reads as the key. */
export const defaultLabel: FieldLabel = (source, key) =>
  SOURCES[source].fields.find((f) => f.key === key)?.label ?? key;
const sourceIds = (t: Term): SourceId[] =>
  t.t === 'leaf'
    ? [t.source]
    : t.t === 'avg'
      ? sourceIds(t.of)
      : t.t === 'op'
        ? [...sourceIds(t.a), ...sourceIds(t.b)]
        : [];
/** The labels of the distinct sources of a term, in the order they first appear. */
export const termSources = (term: Term): string[] => [...new Set(sourceIds(term))].map((s) => SOURCES[s].label);
/** «Συνδυάζει Υπηρεσίες και Καταστάσεις» (2 sources) or «Συνδυάζει Α, Β και Γ»; an empty text for one source or none. */
export function combinesText(labels: string[]): string {
  if (labels.length < 2) return '';
  return 'Συνδυάζει ' + labels.slice(0, -1).join(', ') + ' και ' + labels[labels.length - 1];
}
