// The own fields of the cards (L3.8) as person fields of «Αναλύσεις».
//
// Purpose: `OF_KEY` (the key prefix `of:`), `ownPersonDefs` (the fields a state offers), `ownPersonFacts` (the values of
//   one person), `withOwnPerson` (adds the definitions to the built rows of a source that has a person), `ofKeyOk`.
// Does NOT: join the values to the rows (`personFacts` / `cadreFacts` do, so every source gets them once per person) or
//   change `SOURCES` (the fields are data of the state: the static lists stay the same).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: `fieldIn(source, key)` knows only static fields. The rows bring the definitions in `Built.extra`, as the ΗΚΑΙ cells do,
//   so an unknown or hidden `of:` key is refused by the check of the rows and nothing else changes. «Όλη η Μονάδα» builds each
//   office with `SOURCES[...].build` and no definitions, so its offices do not offer them (each office has its own fields).
// Covering test: test/levels-own-fields.test.ts.
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import { type OwnType, fieldsFor, ownNum, ownValue, typeOf } from '../people/ownFields';
import type { FieldDef, Query, Val } from './types';

/** The key prefix of an own field: `of:<id>`. */
export const OF_KEY = 'of:';
/** True for a well-formed `of:<id>` key. */
/** The heading the screen lists put the own person fields under. */
export const OWN_GROUP = 'Δικά μου πεδία';
export const ofKeyOk = (k: string): boolean => /^of:f[A-Za-z0-9_-]+$/.test(k);

/** null = not a field of «Αναλύσεις»: a phone number is private. */
const TYPE: Record<OwnType, FieldDef['type'] | null> = {
  text: 'cat',
  long: 'cat',
  num: 'num',
  date: 'date',
  time: 'cat',
  phone: null,
  yes: 'bool',
  one: 'cat',
  many: 'cat',
};

/** The fields a state offers (not hidden, in order, no phone). */
export function ownPersonDefs(s: Pick<AppState, 'ownFields'>): FieldDef[] {
  if (!s.ownFields?.length) return [];
  const all = [...fieldsFor(s, 'p'), ...fieldsFor(s, 'c')];
  return [...new Map(all.map((f) => [f.id, f])).values()].flatMap((f) => {
    const type = TYPE[typeOf(f)];
    return type ? [{ key: OF_KEY + f.id, label: f.name, type, grp: OWN_GROUP }] : [];
  });
}

const factOf = (f: OwnField, who: string): Val => {
  const t = typeOf(f);
  const v = ownValue(f, who);
  if (t === 'num') return ownNum(f, who);
  if (t === 'yes') return v ? v === '1' : null;
  return v.replace(/\n+/g, ' ') || null;
};

/**
 * The values of the own fields of the person `who` (`p:<id>` / `c:<id>`); null = not set (a yes/no field with no answer is
 * «—», never counted as «Όχι»). A field not for him, and a phone, has no key.
 */
export function ownPersonFacts(s: Pick<AppState, 'ownFields'>, who: string): Record<string, Val> {
  const out: Record<string, Val> = {};
  for (const f of s.ownFields || []) {
    if (f.hidden || (f.who !== 'pc' && f.who !== who[0]) || !TYPE[typeOf(f)]) continue;
    out[OF_KEY + f.id] = factOf(f, who);
  }
  return out;
}

/** The built rows with the definitions of the own fields, for a source that has the person fields (it has `rank`). */
export function withOwnPerson<B extends { extra?: FieldDef[] }>(
  s: Pick<AppState, 'ownFields'>,
  fields: readonly FieldDef[],
  built: B,
): B {
  if (!s.ownFields?.length || !fields.some((f) => f.key === 'rank')) return built;
  const defs = ownPersonDefs(s);
  return defs.length ? { ...built, extra: [...(built.extra || []), ...defs] } : built;
}

/**
 * The definition of an `of:` key for the check that has no rows (a saved question): the state is not there, so the type
 * is guessed from how the key is used (a `by` or a range filter = a date, a yes/no value = `bool`, else `cat`). The check
 * of the rows (`runQuery`) judges it for real: an unknown or hidden field is refused there.
 */
export function looseOwnDef(q: Query, key: string): FieldDef | undefined {
  if (!ofKeyOk(key)) return undefined;
  const asDate =
    (q.by || []).some((d) => d.field === key && d.by !== undefined) ||
    (q.filters || []).some((f) => f.field === key && (f.op === 'atLeast' || f.op === 'atMost' || f.op === 'between'));
  const asBool = (q.filters || []).some((f) => f.field === key && 'value' in f && typeof f.value === 'boolean');
  return { key, label: key, type: asDate ? 'date' : asBool ? 'bool' : 'cat' };
}
