// The conditions of an «Έντυπο» on own fields («Δικά μου πεδία»): how they are stored, judged and said.
//
// Purpose: `OWN_MARK`, `ownOn` / `ownList` / `eidsOf` (read a pick), `withOwn` / `withEids` (the two writers), `cleanOwn`
//   (at the save), `keepOwn` (the kind changed), `ownPass` / `ownTest` (who passes) and `ownCondWords` / `condWords`.
// Does NOT: judge a value (core/conds/valueRule.ts) or choose the rows (candidates.ts).
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: an older version ignores `pick.own`. So while there are conditions the stored `eids` is exactly `[OWN_MARK]` (the
//   real specialties wait in `own.eids`): the older version then finds nobody and says why, and never prints a wrong list
//   without notice.
// Covering test: test/of-s3a-conds.test.ts.
import { type RuleValue, type ValueRule, type ValueType, ruleMatch, ruleReady, ruleText } from '../conds/valueRule';
import type { ISODate } from '../lib/dates';
import { upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';
import type { OwnCond, RepPick } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { choiceKey } from '../people/ownChoice';
import { type OwnType, typeOf } from '../people/ownTypes';
import { ownMany, ownNum, ownValue } from '../people/ownValues';
import { OWN_KEY } from './ownCols';

/** What an older version reads as the only specialty of the pick: nobody has it. */
export const OWN_MARK = 'ΟΡΟΣ ΣΕ ΔΙΚΟ ΣΟΥ ΠΕΔΙΟ (ΘΕΛΕΙ ΝΕΟΤΕΡΗ ΕΚΔΟΣΗ)';
/** The words for a condition whose field is hidden or deleted. */
export const OWN_GONE = 'Το πεδίο δεν υπάρχει πια';

type Pick2 = Pick<RepPick, 'eids' | 'own'>;
type Fields = Pick<AppState, 'ownFields'>;

/** True while the conditions count: they exist and `OWN_MARK` is still in `eids`. */
export const ownOn = (pk: Pick2): boolean => !!pk.own?.list?.length && !!pk.eids?.includes(OWN_MARK);

/** The conditions of the pick that count. */
export const ownList = (pk: Pick2): OwnCond[] => (ownOn(pk) ? (pk.own as NonNullable<RepPick['own']>).list : []);

/** The specialties the user really picked (never `OWN_MARK`). Every reader of the specialties of a pick asks this. */
export function eidsOf(pk: Pick2): string[] | undefined {
  // a mark whose conditions were lost stays a specialty that nobody has: never a longer list without notice
  if (!ownOn(pk)) return pk.eids;
  const all = [...(pk.own?.eids ?? []), ...(pk.eids as string[]).filter((e) => e !== OWN_MARK)];
  return all.length ? all : undefined;
}

// the stored shape. Both keys are always set (an `undefined` one is not saved), so `{ ...pick, ...result }` is right too
function shaped<T extends Pick2>(pk: T, list: OwnCond[], eids: string[] | undefined): T {
  const kept = eids?.filter((e) => e !== OWN_MARK);
  const real = kept?.length ? kept : undefined;
  return list.length
    ? { ...pk, eids: [OWN_MARK], own: { list, ...(real ? { eids: real } : {}) } }
    : { ...pk, eids: real, own: undefined };
}

/** The pick with these conditions. */
export const withOwn = <T extends Pick2>(pk: T, list: OwnCond[]): T => shaped(pk, list, eidsOf(pk));

/** The pick with these specialties; with no condition it is the plain change of `eids`. */
export const withEids = <T extends Pick2>(pk: T, eids: string[] | undefined): T =>
  ownOn(pk) ? shaped(pk, ownList(pk), eids) : { ...pk, eids, ...(pk.own ? { own: undefined } : {}) };

const TYPE: Record<OwnType, ValueType> = {
  text: 'text',
  long: 'text',
  phone: 'text',
  num: 'num',
  date: 'date',
  time: 'time',
  yes: 'yes',
  one: 'choice',
  many: 'choice',
};

/** The type a condition on this field is judged by. */
export const ruleType = (f: Pick<OwnField, 'kind' | 'as'>): ValueType => TYPE[typeOf(f)];

/** The visible field of a condition; undefined = hidden or deleted. */
export const condField = (s: Fields, k: string): OwnField | undefined =>
  (s.ownFields || []).find((f) => OWN_KEY + f.id === k && !f.hidden);

/** The pick as the form keeps it: the conditions with no value yet are not stored. */
export function cleanOwn<T extends Pick2>(s: Fields, pk: T): T {
  if (!pk.own) return pk;
  const list = ownList(pk).filter((c) => {
    const f = condField(s, c.k);
    return !f || ruleReady(ruleType(f), c.rule);
  });
  return withOwn(pk, list);
}

/**
 * The conditions that stay when the kind of the table changes: those whose field is for the new kind of person.
 * `sides` = 'p' | 'c' before and after; without the fields they stay only when the side does not change.
 */
export function keepOwn(pk: Pick2, from: 'p' | 'c', to: 'p' | 'c', fields: readonly OwnField[] | undefined): OwnCond[] {
  return ownList(pk).filter((c) => {
    const f = fields?.find((x) => OWN_KEY + x.id === c.k);
    return f ? f.who === 'pc' || f.who === to : from === to;
  });
}

const sameChoice = (f: OwnField, name: string): string => choiceKey(f, upperKey(name));

function personValue(f: OwnField, ref: string): RuleValue {
  const t = typeOf(f);
  if (t === 'num') return ownNum(f, ref);
  const v = ownValue(f, ref);
  if (t === 'one') return v ? [sameChoice(f, v)] : [];
  if (t === 'many') return ownMany(f, ref).map((c) => sameChoice(f, c));
  return v;
}

/**
 * Who passes ALL the conditions on the day of the paper; null = there is no condition to judge.
 * The person is `p:<pid>` or `c:<cid>`. A hidden or deleted field lets nobody in, and a field that is not for this kind of
 * person leaves him out.
 */
export const ownPass = (s: Fields, pk: Pick2, d: ISODate): ((ref: string) => boolean) | null =>
  ownTest(s, ownList(pk), d);

/** `ownPass` of a plain list of conditions (also of «Μόνο κάποιοι…» of a count). */
export function ownTest(s: Fields, list: OwnCond[], d: ISODate): ((ref: string) => boolean) | null {
  const tests = list.flatMap((c): ((ref: string) => boolean)[] => {
    const f = condField(s, c.k);
    if (!f) return [() => false];
    const type = ruleType(f);
    if (!ruleReady(type, c.rule)) return [];
    const rule: ValueRule =
      type === 'choice' && c.rule.v ? { ...c.rule, v: c.rule.v.map((n) => sameChoice(f, n)) } : c.rule;
    return [(ref) => (f.who === 'pc' || f.who === ref[0]) && ruleMatch(type, rule, personValue(f, ref), d)];
  });
  return tests.length ? (ref) => tests.every((t) => t(ref)) : null;
}

/** The names of choices as they are now (a renamed choice shows its new name; one that left the list stays). */
export const choiceNames = (f: OwnField, names: readonly string[]): string[] =>
  names.map((n) => (f.items || []).find((i) => upperKey(i) === sameChoice(f, n)) ?? n);

/** One phrase for each condition, for the summary of a form: «Δίπλωμα: Γ ή Δ». */
export const ownCondWords = (s: Fields, pk: Pick2): string[] => condWords(s, ownList(pk));

/** `ownCondWords` of a plain list of conditions. */
export function condWords(s: Fields, list: OwnCond[]): string[] {
  return list.flatMap((c) => {
    const f = condField(s, c.k);
    if (!f) return [OWN_GONE];
    const type = ruleType(f);
    const rule = type === 'choice' && c.rule.v ? { ...c.rule, v: choiceNames(f, c.rule.v) } : c.rule;
    const words = ruleText(type, rule);
    return words ? [f.name + ': ' + words] : [];
  });
}
