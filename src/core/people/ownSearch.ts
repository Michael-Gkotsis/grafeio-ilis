// The words of the own fields that the people searches look in (pure).
//
// Purpose: `ownWords` (person key → the normalised text of his own fields, built once for each `ownFields` list) and `ownHit`
//   (the «Όνομα: τιμή» of the field that holds a searched word).
// Does NOT: search (the callers do: entities/person `searchPeople`, `cadreSearch`) or read hidden fields.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: only text, long text, phone and list values are searched; a date, a time, a number or «Ναι» would match half the unit.
//   The raw value is searched, so «(παλιό)» of a choice that left its list is never a hit.
// Covering test: test/own-fields-find.test.ts.
import { normGreek } from '../lib/text';
import type { OwnField } from '../model/ownField';
import { fieldsFor, ownLine, ownValue, typeOf, type OwnType } from './ownFields';

const SEARCHED: ReadonlySet<OwnType> = new Set(['text', 'long', 'phone', 'one', 'many']);
const HIT_MAX = 60;

const searchFields = (own: readonly OwnField[], who: 'p' | 'c'): OwnField[] =>
  fieldsFor({ ownFields: own as OwnField[] }, who).filter((f) => SEARCHED.has(typeOf(f)));

const NONE: ReadonlyMap<string, string> = new Map();
// why: a WeakMap by the list itself, so the words are rebuilt only when the fields or their values change
const cache = new WeakMap<readonly OwnField[], Partial<Record<'p' | 'c', ReadonlyMap<string, string>>>>();

function build(own: readonly OwnField[], who: 'p' | 'c'): ReadonlyMap<string, string> {
  const raw = new Map<string, string[]>();
  for (const f of searchFields(own, who))
    for (const [key, v] of Object.entries(f.vals)) {
      if (!key.startsWith(who)) continue;
      const parts = raw.get(key);
      if (parts) parts.push(v);
      else raw.set(key, [v]);
    }
  // a line break between two values, so one searched word never spans them
  return new Map([...raw].map(([key, parts]) => [key, normGreek(parts.join('\n'))]));
}

/** Person key (`p:<pid>` / `c:<cid>`) → the searched text of his own fields, as `normGreek` gives it. */
export function ownWords(own: readonly OwnField[] | undefined, who: 'p' | 'c'): ReadonlyMap<string, string> {
  if (!own?.length) return NONE;
  const held = cache.get(own) ?? {};
  cache.set(own, held);
  held[who] ??= build(own, who);
  return held[who] ?? NONE;
}

/**
 * «Επάγγελμα: Ηλεκτρολόγος» of the first searched field of the person that holds one of `words` (each `normGreek`), or ''.
 */
export function ownHit(own: readonly OwnField[] | undefined, key: string, words: readonly string[]): string {
  const who = key.startsWith('c') ? 'c' : 'p';
  const f = searchFields(own ?? [], who).find((x) => {
    const text = normGreek(ownValue(x, key));
    return !!text && words.some((w) => text.includes(w));
  });
  if (!f) return '';
  const value = ownLine(f, key);
  return `${f.name}: ${value.length > HIT_MAX ? value.slice(0, HIT_MAX - 1) + '…' : value}`;
}
