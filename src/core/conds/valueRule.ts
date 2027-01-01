// A condition on one value, by the type of the value (pure).
//
// Purpose: `ValueType`, `ValueRule`, `ruleOps` (what can be asked of a type), `ruleReady`, `ruleMatch`, `readRule` and
//   `ruleText` (Greek words).
// Does NOT: know where the value comes from (an own field or anything else) or what a choice was called before: the caller
//   gives the names as they are now.
// Owner layer: core/conds (pure: no fs, no Electron, no React).
// Why: one rule for every column that can have a condition. A rule with no value yet never cuts anybody.
// Covering test: test/of-s3a-rule.test.ts.
import { addDays, dmy, type ISODate } from '../lib/dates';
import { normGreek, upperKey } from '../lib/text';

export type ValueType = 'text' | 'num' | 'date' | 'time' | 'yes' | 'choice';

export type RuleOp =
  | 'set'
  | 'empty'
  | 'any'
  | 'all'
  | 'none'
  | 'has'
  | 'min'
  | 'max'
  | 'between'
  | 'before'
  | 'after'
  | 'next'
  | 'past'
  | 'yes'
  | 'no';

/** `v` = names of choices; `a` / `b` = the text, number, time or date asked; `n` = days. */
export interface ValueRule {
  op: RuleOp;
  v?: string[];
  a?: string;
  b?: string;
  n?: number;
}

/** The value of one person: a number for a number, the chosen names for «Πολλές από λίστα»; null / '' / [] = no value. */
export type RuleValue = string | string[] | number | null;

const OPS: Record<ValueType, RuleOp[]> = {
  text: ['has', 'set', 'empty'],
  num: ['min', 'max', 'between', 'set', 'empty'],
  time: ['min', 'max', 'between', 'set', 'empty'],
  date: ['before', 'after', 'between', 'next', 'past', 'set', 'empty'],
  yes: ['yes', 'no', 'set', 'empty'],
  choice: ['any', 'none', 'all', 'set', 'empty'],
};

/** The questions a type can be asked, in the order of the screen. */
export const ruleOps = (type: ValueType): RuleOp[] => [...OPS[type]];

const NUM = /^-?\d+([.,]\d+)?$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 36500;

const numOf = (s: string | undefined): number | null => {
  const t = (s ?? '').trim();
  return NUM.test(t) ? Number(t.replace(',', '.')) : null;
};

// a bound as it is compared: a number, or a text whose order is the order of time
const bound = (type: ValueType, s: string | undefined): number | string | null => {
  if (type === 'num') return numOf(s);
  const t = (s ?? '').trim();
  return (type === 'time' ? TIME : DATE).test(t) ? t : null;
};

/** True when the rule has all it needs to be judged. */
export function ruleReady(type: ValueType, r: ValueRule): boolean {
  if (!OPS[type].includes(r.op)) return false;
  switch (r.op) {
    case 'any':
    case 'all':
    case 'none':
      return !!r.v?.length;
    case 'has':
      return !!r.a?.trim();
    case 'min':
    case 'after':
    case 'max':
    case 'before':
      return bound(type, r.a) !== null;
    case 'between':
      return bound(type, r.a) !== null && bound(type, r.b) !== null;
    case 'next':
      return Number.isInteger(r.n) && (r.n as number) >= 0 && (r.n as number) <= MAX_DAYS;
    default:
      return true;
  }
}

const emptyValue = (v: RuleValue): boolean => v === null || v === '' || (Array.isArray(v) && !v.length);

function choiceMatch(op: RuleOp, asked: string[], value: RuleValue): boolean {
  const held = new Set((Array.isArray(value) ? value : value === null ? [] : [String(value)]).map(upperKey));
  const want = asked.map(upperKey);
  if (op === 'all') return want.every((w) => held.has(w));
  return want.some((w) => held.has(w)) === (op === 'any');
}

function orderMatch(type: ValueType, r: ValueRule, value: RuleValue, day: ISODate): boolean {
  const v = type === 'num' ? (typeof value === 'number' ? value : numOf(String(value))) : String(value);
  if (v === null) return false;
  if (r.op === 'past') return v < day;
  if (r.op === 'next') return v >= day && v <= addDays(day, r.n as number);
  const a = bound(type, r.a) as number | string;
  if (r.op === 'before') return v < a;
  if (r.op === 'after') return v > a;
  if (r.op === 'min') return v >= a;
  if (r.op === 'max') return v <= a;
  const b = bound(type, r.b) as number | string;
  return a <= b ? v >= a && v <= b : v >= b && v <= a;
}

/**
 * Whether a value passes the rule on the day of the paper `day`. A rule that is not ready passes everybody. A person with
 * no value fails every question but `empty` and `none`.
 * - `min` / `max` / `between` / `after` of dates: `before` and `after` leave the day itself out, `between` takes both ends.
 * - `next n` = from `day` to `day + n`; `past` = before `day`.
 * - `no` = «Όχι» as written: a value that is not set is not «Όχι».
 */
export function ruleMatch(type: ValueType, r: ValueRule, value: RuleValue, day: ISODate): boolean {
  if (!ruleReady(type, r)) return true;
  const empty = emptyValue(value);
  if (r.op === 'empty') return empty;
  if (r.op === 'set') return !empty;
  if (type === 'choice') return choiceMatch(r.op, r.v as string[], empty ? [] : value);
  if (empty) return false;
  if (r.op === 'yes') return value === '1';
  if (r.op === 'no') return value === '0';
  if (r.op === 'has') return normGreek(value).includes(normGreek(r.a));
  return orderMatch(type, r, value, day);
}

const ALL_OPS = new Set<string>(Object.values(OPS).flat());

/** A stored rule, or null when it is not one. */
export function readRule(x: unknown): ValueRule | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.op !== 'string' || !ALL_OPS.has(o.op)) return null;
  const out: ValueRule = { op: o.op as RuleOp };
  if (Array.isArray(o.v)) out.v = o.v.filter((i): i is string => typeof i === 'string' && !!i);
  if (typeof o.a === 'string') out.a = o.a;
  if (typeof o.b === 'string') out.b = o.b;
  if (typeof o.n === 'number' && Number.isFinite(o.n)) out.n = o.n;
  return out;
}

/** The Greek words of each question, as the buttons of the screen show them. */
export function opWord(op: RuleOp): string {
  if (op === 'min') return 'Από';
  if (op === 'max') return 'Ως';
  if (op === 'between') return 'Από – ως';
  const words: Record<Exclude<RuleOp, 'min' | 'max' | 'between'>, string> = {
    set: 'Έχει τιμή',
    empty: 'Κενό',
    any: 'Ένα από',
    all: 'Όλα',
    none: 'Όχι αυτά',
    has: 'Περιέχει',
    before: 'Πριν από',
    after: 'Μετά από',
    next: 'Στις επόμενες μέρες',
    past: 'Πέρασε',
    yes: 'Ναι',
    no: 'Όχι',
  };
  return words[op];
}

const shown = (type: ValueType, s: string | undefined): string =>
  type === 'date' && DATE.test((s ?? '').trim()) ? dmy((s as string).trim()) : (s ?? '').trim();

/** The rule in words («από 3 ως 5», «ένα από: Α, Β», «στις επόμενες 30 μέρες»); '' for a rule that is not ready. */
export function ruleText(type: ValueType, r: ValueRule): string {
  if (!ruleReady(type, r)) return '';
  const a = shown(type, r.a);
  switch (r.op) {
    case 'set':
      return 'έχει τιμή';
    case 'empty':
      return 'κενό';
    case 'any':
      return (r.v as string[]).join(' ή ');
    case 'all':
      return 'όλα: ' + (r.v as string[]).join(', ');
    case 'none':
      return 'όχι ' + (r.v as string[]).join(', ');
    case 'has':
      return 'περιέχει «' + a + '»';
    case 'min':
      return 'από ' + a;
    case 'max':
      return 'ως ' + a;
    case 'between':
      return 'από ' + a + ' ως ' + shown(type, r.b);
    case 'before':
      return 'πριν από ' + a;
    case 'after':
      return 'μετά από ' + a;
    case 'next':
      return r.n === 0 ? 'τη μέρα του χαρτιού' : r.n === 1 ? 'ως την επόμενη μέρα' : 'στις επόμενες ' + r.n + ' μέρες';
    case 'past':
      return 'πέρασε';
    case 'yes':
      return 'ναι';
    default:
      return 'όχι';
  }
}
