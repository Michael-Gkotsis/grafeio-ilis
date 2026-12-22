// L25.2: «Αναλύσεις» has a decision for ALL the data of the app, and never offers a personal field.
//
// Purpose: every `KV_KEYS` entry and every table of the schema has an entry in the registry; the fields of the
//   sources are unique, in Greek, and none is a name, ΑΣΜ, phone, e-mail, ΑΜΚΑ, IBAN or ΑΦΜ.
// Does NOT: run a query (analytics-query.test.ts). The compiler checks the other half: `STATE_USE` and `PERSON_USE`
//   are `Record<keyof …>`, so a new field of `AppState` or `Person` does not compile until it is decided.
import { describe, expect, it } from 'vitest';
import { PERSON_USE, STATE_USE, TABLE_USE } from '../src/core/analytics/registry';
import { PERSON_FIELDS, CADRE_FIELDS } from '../src/core/analytics/personFields';
import { SOURCES } from '../src/core/analytics/sources';
import { SOURCE_IDS } from '../src/core/analytics/types';
import { KV_KEYS, isRetiredKv } from '../src/main/shared/db/kv';
import { MIGRATIONS } from '../src/main/shared/db/schema';

const PERSONAL = /iban|amka|afm|phone|e-?mail|asm|^last$|^first$|^father$|name|blood|^notes$/i;

describe('all the data has a decision', () => {
  it('every KV key is a field of the state with a decision (a retired key is no field any more)', () => {
    for (const k of KV_KEYS.filter((x) => !isRetiredKv(x))) expect(STATE_USE, k).toHaveProperty(k);
  });
  it('every table of the schema has a decision', () => {
    const tables = MIGRATIONS.flatMap((m) => [...m.matchAll(/CREATE TABLE (\w+)/g)].map((x) => x[1]));
    expect(tables.length).toBeGreaterThanOrEqual(7);
    for (const t of tables) expect(TABLE_USE, t).toHaveProperty(t);
  });
  it('a decision names a real source, and a skip gives a reason in English', () => {
    for (const [k, u] of [...Object.entries(STATE_USE), ...Object.entries(TABLE_USE)]) {
      if (typeof u === 'string') expect(SOURCE_IDS, k).toContain(u);
      else expect(Object.values(u)[0].length, k).toBeGreaterThan(8);
    }
  });
  it('every source is in the list, with fields', () => {
    expect(Object.keys(SOURCES).sort()).toEqual([...SOURCE_IDS].sort());
    for (const id of SOURCE_IDS) expect(SOURCES[id].fields.length, id).toBeGreaterThan(0);
  });
  it('a person field marked group, date or num has a field with that `src`, and the other way', () => {
    const srcs = new Set(PERSON_FIELDS.flatMap((f) => (f.src ? [f.src] : [])));
    for (const [k, u] of Object.entries(PERSON_USE)) {
      const used = u === 'group' || u === 'date' || u === 'num';
      expect(srcs.has(k), k).toBe(used);
    }
    for (const s of srcs) expect(PERSON_USE, s).toHaveProperty(s);
  });
});

describe('the fields', () => {
  it('are unique in a source, in Greek, and typed', () => {
    for (const src of Object.values(SOURCES)) {
      const keys = src.fields.map((f) => f.key);
      expect(new Set(keys).size, src.id).toBe(keys.length);
      for (const f of src.fields) {
        expect(f.label, src.id + '.' + f.key).toMatch(/[Α-Ωα-ω]/);
        expect(['cat', 'num', 'date', 'bool']).toContain(f.type);
      }
    }
  });
  it('never offer a name, ΑΣΜ, phone, e-mail, ΑΜΚΑ, IBAN or ΑΦΜ as a group or a measure', () => {
    for (const f of [...PERSON_FIELDS, ...CADRE_FIELDS, ...Object.values(SOURCES).flatMap((s) => s.fields)])
      expect(f.key, f.key).not.toMatch(PERSONAL);
  });
  it('a field that comes from a skipped or drill-only person field does not exist', () => {
    const personal = Object.entries(PERSON_USE).flatMap(([k, u]) =>
      typeof u === 'object' || u === 'drill' ? [k] : [],
    );
    for (const f of PERSON_FIELDS) expect(personal, f.key).not.toContain(f.src);
  });
});
