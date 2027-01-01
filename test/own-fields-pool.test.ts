// Own fields stage 5b: a company soldier brings the values a unit service asks for.
//
// Purpose: `poolOf` takes only the values of fields the unit's services ask for, under the unit's ids; `withBelow` puts
//   them in, `stripBelow` takes them out; the seat rule and the picker words are those of an own man; the cache and the desk
//   pool file keep them; with nothing asked every byte is as before; the papers write nothing new for a company man.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { poolsOf } from '../src/main/shared/db/pool';
import { apply } from '../src/shared/commands';
import { runOnPools } from '../src/main/features/commands/onPools';
import { personGet } from '../src/core/excel-in/cellMapCombo';
import { needBlock } from '../src/core/duty/needRule';
import { poolOf, stripBelow, withBelow } from '../src/core/org';
import { deskPoolJson, readDeskPool } from '../src/core/org/deskPool';
import { wantedOwn, wantSig } from '../src/core/org/poolOwn';
import type { BlockDef } from '../src/core/model/duty';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState, type AppState } from '../src/core/model/state';
import { fieldsFor } from '../src/core/people/ownFields';
import { fakePeople } from './fixtures';

const DAY = '2026-10-13';
const ctx = { today: DAY, newId: () => 'x' };
const soldiers = (n: number) => fakePeople(n).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const licence = (id: string, vals: Record<string, string>, items = ['Β', 'Γ', 'Δ']): OwnField => ({
  id,
  name: 'Δίπλωμα',
  kind: 'list',
  who: 'p',
  desk: 'main',
  vals,
  items,
});
const block = (need: boolean): BlockDef => ({
  id: 'u1',
  kind: 'th',
  name: 'ΟΔΗΓΟΣ',
  armed: false,
  custom: true,
  posts: [{ k: 'u1s1', label: 'Θ1', short: 'Θ1' }],
  ...(need && { need: { list: [{ k: 'of:a1', rule: { op: 'any' as const, v: ['Γ', 'Δ'] } }] } }),
});
const unit = (need = true): AppState => {
  const s = emptyState();
  return {
    ...s,
    ownFields: [licence('a1', {}), { ...licence('a2', {}), name: 'Άλλο' }],
    settings: { ...s.settings, blocks: [block(need)] },
  };
};
const company = (): AppState => ({
  ...emptyState(),
  people: soldiers(3),
  // the company's own ids and spelling; the third man has nothing
  ownFields: [
    licence('z9', { 'p:1': 'Β', 'p:2': 'γ' }, ['Β', 'γ']),
    { ...licence('z8', { 'p:1': 'Δ' }), name: 'Άλλο' },
  ],
});
const office = { id: 'A', level: 'company' as const, name: '1ος Λόχος' };
const pool = (u: AppState, c = company()) => poolOf(office, 0, c, DAY, DAY, 'U', DAY, wantedOwn(u));
const P = (n: number) => 1_000_000 + n;

describe('the values a company sends for the unit services', () => {
  it('only the asked fields, under the unit ids, with the unit spelling', () => {
    expect(wantedOwn(unit()).map((f) => f.id)).toEqual(['a1']);
    expect(pool(unit()).own).toEqual({ a1: { ['p:' + P(1)]: 'Β', ['p:' + P(2)]: 'Γ' } });
  });
  it('nothing asked: no `own`, the same pool and the same state as before', () => {
    const u = unit(false);
    expect(wantedOwn(u)).toEqual([]);
    expect(wantSig(wantedOwn(u))).toBeUndefined();
    const p = pool(u);
    expect(JSON.stringify(p)).toBe(JSON.stringify(poolOf(office, 0, company(), DAY, DAY, 'U', DAY)));
    expect(withBelow(u, [p]).ownFields).toBe(u.ownFields);
    const { ownFields: _f, ...bare } = u;
    expect('ownFields' in withBelow(bare as AppState, [p])).toBe(false);
  });
  it('withBelow puts them in, the seat rule reads them, stripBelow takes them out', () => {
    const u = unit();
    const pools = [pool(u)];
    const over = withBelow(u, pools);
    const post = { need: u.settings.blocks![0].need };
    expect(needBlock(over, DAY, P(2), post)).toBeNull();
    expect(needBlock(over, DAY, P(1), post)).toBe(needBlock(over, DAY, P(3), post));
    expect(needBlock(over, DAY, P(3), post)).toBe('Ζητά Δίπλωμα: Γ ή Δ');
    expect(withBelow(u, pools).ownFields).toBe(over.ownFields);
    expect(stripBelow(u, over, over)!.ownFields).toBe(u.ownFields);
    expect(stripBelow(u, over, { ...over, ownFields: [...over.ownFields!] })).toBeNull();
  });
  it('the fill takes the man who has it and saves no value in the unit data', () => {
    const u = unit();
    const r = runOnPools(u, [pool(u)], (s) => apply(s, { t: 'autofill', date: DAY }, ctx));
    expect(r.state.guards[DAY]).toEqual({ u1s1: P(2) });
    expect(r.state.ownFields).toBe(u.ownFields);
  });
  it('a paper writes no own field of a company man', () => {
    const u = unit();
    const over = withBelow(u, [pool(u)]);
    const own = fieldsFor(over, 'p');
    const man = over.people.find((p) => p.id === P(2))!;
    expect(personGet(man, own)('of:a1')).toBe('');
  });
  it('the desk pool file carries them and drops junk', () => {
    const p = pool(unit());
    const file = deskPoolJson('U', [p], { at: DAY, from: DAY, to: DAY });
    expect(readDeskPool(JSON.parse(JSON.stringify(file)), 'U')!.pools[0].own).toEqual(p.own);
    const junk = { ...file, pools: [{ ...p, own: { a1: { k: 3, j: 'Γ' }, b: 'x' } }] };
    expect(readDeskPool(junk, 'U')!.pools[0].own).toEqual({ a1: { j: 'Γ' } });
  });
});

describe('the cache file of a pool', () => {
  it('is made again when the unit asks for other fields; with nothing asked it has no `want`', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-ownpool-'));
    const wasm = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
    const st = new Store(path.join(dir, 'orgs', 'A'), wasm);
    fs.mkdirSync(path.join(dir, 'orgs', 'A'), { recursive: true });
    await st.open();
    st.commit(company());
    st.flush();
    st.close();
    const of = (u: AppState) => poolsOf(dir, wasm, [office], DAY, 'U', [], wantedOwn(u));
    expect((await of(unit(false)))[0].own).toBeUndefined();
    expect((await of(unit()))[0].own).toEqual(pool(unit()).own);
    expect((await of(unit()))[0].own).toEqual(pool(unit()).own);
    expect((await of(unit(false)))[0].own).toBeUndefined();
  }, 60_000);
});
