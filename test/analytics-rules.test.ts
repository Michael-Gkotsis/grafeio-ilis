// L25.16: the stored numbers of the findings rules: the reader, `saveDef` / `deleteDef` and the database round trip.
//
// Purpose: a good entry is read as it is; junk, unknown properties and unknown rule ids are dropped and nothing throws; the id
//   is always 'rule:<rule>'; one `saveDef` is one undo; an older version reads the kind as unknown and leaves it out.
// Does NOT: run a rule (analytics-findings.test.ts) or draw (analyses-findings-screen.test.ts).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { readDefs, type TileDef } from '../src/core/analytics/defs';
import { RULE_IDS, ruleDefId, type RuleDef } from '../src/core/analytics/ruleDefs';
import { emptyState } from '../src/core/model/state';
import { Store } from '../src/main/db';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const ctx = { today: '2026-12-15', newId: () => 'u1' };
const rule = (o: Partial<RuleDef> = {}): RuleDef => ({
  id: 'rule:noDuty',
  kind: 'rule',
  rule: 'noDuty',
  on: true,
  ...o,
});

describe('the reader', () => {
  it('keeps a good rule and every number, the tone and the hidden keys', () => {
    const r = rule({ on: false, num: 3, days: 20, tone: 'bad', hide: ['noDuty@5'] });
    expect(readDefs([r])).toEqual([r]);
    expect(RULE_IDS.map(ruleDefId)).toEqual(RULE_IDS.map((x) => 'rule:' + x));
  });
  it('drops an unknown rule, an unknown property and a bad value; it never throws', () => {
    expect(readDefs([{ id: 'rule:zzz', kind: 'rule', rule: 'zzz', on: true }])).toEqual([]);
    expect(readDefs([{ ...rule(), junk: 1, id: 'other' }])).toEqual([rule()]);
    expect(readDefs([{ ...rule(), num: -1, days: 1.5, tone: 'ok', hide: ['', 4, 'a@1'] }])).toEqual([
      rule({ hide: ['a@1'] }),
    ]);
    expect(readDefs([{ ...rule(), num: 999 }])).toEqual([rule()]);
    expect(readDefs([null, 5, 'x', { kind: 'rule' }, { id: 'rule:x', kind: 'rule' }])).toEqual([]);
    expect(readDefs([{ ...rule(), on: 'no' }])).toEqual([rule()]);
  });
});

describe('the commands', () => {
  it('saves a rule, replaces it by its id and deletes it (back to the defaults)', () => {
    const a = apply(emptyState(), { t: 'saveDef', def: rule({ days: 20 }) }, ctx);
    expect(a.text).toBe('Αποθήκευση κανόνα «Χωρίς υπηρεσία για μέρες»');
    expect(a.state.anaDefs).toEqual([rule({ days: 20 })]);
    const b = apply(a.state, { t: 'saveDef', def: rule({ days: 30 }) }, ctx);
    expect(b.state.anaDefs).toEqual([rule({ days: 30 })]);
    const c = apply(b.state, { t: 'deleteDef', id: 'rule:noDuty' }, ctx);
    expect(c.state.anaDefs).toEqual([]);
    expect(c.text).toBe('Διαγραφή κανόνα «Χωρίς υπηρεσία για μέρες»');
  });
  it('refuses a rule that has no known id', () => {
    const bad = { ...rule(), rule: 'zzz' } as unknown as RuleDef;
    expect(() => apply(emptyState(), { t: 'saveDef', def: bad }, ctx)).toThrow(/κανόνας/);
  });
  it('does not touch the followed measures or tiles', () => {
    const tile = {
      id: 't1',
      kind: 'tile',
      measure: 'cat:total',
      colour: 'dark',
      under: [],
      press: 'measure',
      where: ['analyses'],
      order: 1,
      big: true,
    } as TileDef;
    const s = apply(emptyState(), { t: 'saveDef', def: tile }, ctx).state;
    const r = apply(s, { t: 'saveDef', def: rule() }, ctx).state;
    expect(r.anaDefs).toEqual([tile, rule()]);
    const f = apply(r, { t: 'setFollow', tiles: [], note: 'x' }, ctx).state;
    expect(f.anaDefs).toEqual([rule()]);
  });
});

describe('the database', () => {
  it('round trips and one undo takes back one change', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gir-'));
    let st = new Store(dir, WASM);
    await st.open();
    const p1 = st.commit(apply(st.state, { t: 'saveDef', def: rule({ days: 20 }) }, ctx).state);
    const p2 = st.commit(apply(st.state, { t: 'saveDef', def: rule({ days: 20, hide: ['noDuty@4'] }) }, ctx).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.anaDefs).toEqual([rule({ days: 20, hide: ['noDuty@4'] })]);
    st.revert(p2);
    expect(st.state.anaDefs).toEqual([rule({ days: 20 })]);
    st.revert(p1);
    expect(st.state.anaDefs ?? []).toEqual([]);
    st.close();
  });
});
