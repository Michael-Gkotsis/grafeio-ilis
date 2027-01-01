// Filters and sorting by the own fields (pure): the filter key, its match, its words, its choices and the column order.
//
// Purpose: `ownFilterKey` / `isOwnFilter`, `ownMatch`, `ownFilterText`, `ownFilterGroups` (the choices of the select
//   «Δικά μου πεδία» with their counts) and `ownCompare` (the sort of an own column).
// Does NOT: draw, keep the chosen filter (route params and saved lists) or change a paper.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: one place, so the two lists, the month calendars and the saved lists agree. The key is
//   `own:<fieldId>:<what>`, what = `=<upperKey of a choice>`, `yes`, `no`, `has` or `none`. A key whose field is gone or
//   hidden matches NOBODY, never everybody. An older version reads a saved `own:` list as «no filter» or as nobody.
// Covering test: test/own-fields-find.test.ts.
import { collator, upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';
import { choiceKey } from './ownChoice';
import { ownMany, ownNum, ownValue, ownLine, typeOf } from './ownFields';

const PREFIX = 'own:';
const GONE = 'Δικό μου πεδίο που δεν υπάρχει πια';
const WORD: Record<string, string> = { yes: 'Ναι', no: 'Όχι', has: 'Με τιμή', none: 'Χωρίς τιμή' };

/** One choice of the select: `value` is the filter key. */
export interface OwnChoice {
  value: string;
  label: string;
  n: number;
}
/** The choices of one field (an `<optgroup>`). */
export interface OwnGroup {
  id: string;
  name: string;
  options: OwnChoice[];
}

export const isOwnFilter = (key: unknown): boolean => typeof key === 'string' && key.startsWith(PREFIX);
export const ownFilterKey = (id: string, what: string): string => `${PREFIX}${id}:${what}`;

/** The field and the `what` of a key, when the field is there, shown, and for this kind of person. */
function parse(fields: readonly OwnField[] | undefined, key: string, who: 'p' | 'c') {
  const rest = key.slice(PREFIX.length);
  const at = rest.indexOf(':');
  const id = rest.slice(0, at);
  const f = at < 0 ? undefined : fields?.find((x) => x.id === id && !x.hidden && (x.who === 'pc' || x.who === who));
  if (!f) return null;
  const what = rest.slice(at + 1);
  return { f, what: what.startsWith('=') ? '=' + choiceKey(f, what.slice(1)) : what };
}

/** Whether the key names a shown field for this kind of person. A total ignores a filter on a field it does not have. */
export const ownFilterHas = (fields: readonly OwnField[] | undefined, key: string, who: 'p' | 'c'): boolean =>
  !!parse(fields, key, who);

/** The choices the person has: each of a «many» value, else the value. */
const chosen = (f: OwnField, person: string): string[] => {
  if (typeOf(f) === 'many') return ownMany(f, person);
  const v = ownValue(f, person);
  return v ? [v] : [];
};

/** Every `what` that is true for the person. */
function whats(f: OwnField, person: string): string[] {
  const v = ownValue(f, person);
  if (!v) return ['none'];
  const t = typeOf(f);
  if (t === 'yes') return ['has', v === '1' ? 'yes' : 'no'];
  if (t !== 'one' && t !== 'many') return ['has'];
  return ['has', ...chosen(f, person).map((c) => '=' + upperKey(c))];
}

/** Whether the person (`p:<pid>` / `c:<cid>`) passes the filter. A gone or hidden field: false. */
export function ownMatch(fields: readonly OwnField[] | undefined, key: string, person: string): boolean {
  const hit = parse(fields, key, person.startsWith('c') ? 'c' : 'p');
  return !!hit && whats(hit.f, person).includes(hit.what);
}

/** «Επάγγελμα: Ηλεκτρολόγος», or that the field is not there any more. */
export function ownFilterText(fields: readonly OwnField[] | undefined, key: string, who: 'p' | 'c'): string {
  const hit = parse(fields, key, who);
  if (!hit) return GONE;
  const { f, what } = hit;
  if (!what.startsWith('=')) return `${f.name}: ${WORD[what] ?? what}`;
  const want = what.slice(1);
  const held = () => Object.keys(f.vals).flatMap((p) => chosen(f, p));
  const word = f.items?.find((i) => upperKey(i) === want) ?? held().find((c) => upperKey(c) === want) ?? want;
  return `${f.name}: ${word}`;
}

/** The choices of a list field that somebody of `people` has: the list's order, then the ones that left the list. */
function listChoices(f: OwnField, people: readonly string[]): [string, string][] {
  const held = new Map<string, string>();
  for (const p of people) for (const c of chosen(f, p)) held.set(upperKey(c), c);
  const inList = (f.items || []).map(upperKey).filter((k) => held.has(k));
  const order = [...new Set([...inList, ...held.keys()])];
  return order.map((k) => ['=' + k, held.get(k) ?? k]);
}

function groupOf(f: OwnField, people: readonly string[], counted: readonly string[]): OwnGroup {
  const tally = new Map<string, number>();
  for (const p of counted) for (const w of whats(f, p)) tally.set(w, (tally.get(w) ?? 0) + 1);
  const t = typeOf(f);
  const own: [string, string][] =
    t === 'one' || t === 'many'
      ? listChoices(f, people)
      : t === 'yes'
        ? [
            ['yes', WORD.yes],
            ['no', WORD.no],
          ]
        : [];
  const all: [string, string][] = [...own, ['has', WORD.has], ['none', WORD.none]];
  return {
    id: f.id,
    name: f.name,
    options: all.map(([what, label]) => ({ value: ownFilterKey(f.id, what), label, n: tally.get(what) ?? 0 })),
  };
}

/**
 * The choices of the select.
 * @param fields - the visible fields of this kind of person (`fieldsFor`)
 * @param people - the person keys the choices come from (everybody in strength)
 * @param counted - the person keys the numbers count
 * @returns [] when no field has a value: the select is then not drawn
 */
export function ownFilterGroups(
  fields: readonly OwnField[],
  people: readonly string[],
  counted: readonly string[] = people,
): OwnGroup[] {
  if (!fields.some((f) => people.some((p) => f.vals[p]))) return [];
  return fields.map((f) => groupOf(f, people, counted));
}

/** The order of two people in the column of a field: by number or date where it is one; empty last in BOTH directions. */
export function ownCompare(f: OwnField, a: string, b: string, dir: number): number {
  const x = ownValue(f, a);
  const y = ownValue(f, b);
  if (!x || !y) return x === y ? 0 : x ? -1 : 1;
  const t = typeOf(f);
  if (t === 'num') return ((ownNum(f, a) ?? 0) - (ownNum(f, b) ?? 0)) * dir;
  if (t === 'date' || t === 'time') return (x < y ? -1 : x > y ? 1 : 0) * dir;
  return collator.compare(ownLine(f, a), ownLine(f, b)) * dir;
}
