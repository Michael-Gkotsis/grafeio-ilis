// Λ/Υ and Δ/Υ as two services: the commands of today and the ones an older version sends, with undo.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { blocksOf, type AppState } from '../src/shared/domain';
import { postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-10-12';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'c' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const blk = (s: AppState, id: string) => blocksOf(s.settings, 'sven').find((b) => b.id === id)!;
const edit = (s: AppState, id: string, patch: object) =>
  run(s, { t: 'editBlock', phase: 'sven', id, name: '', hrs: {}, ...patch } as Command);
const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

describe('each of the two is a service of its own', () => {
  it('name, dates, armed, «Όλοι με πόστο», essoShare and a second seat change one service only', () => {
    const s0 = fakeState(10);
    let s = edit(s0, 'ly1', {
      name: 'Λοχίας Υπηρεσίας',
      armed: true,
      withPost: true,
      essoShare: true,
      from: D,
      per: 2,
    });
    expect(blk(s, 'ly1')).toMatchObject({
      name: 'Λοχίας Υπηρεσίας',
      armed: true,
      withPost: true,
      essoShare: true,
      from: D,
    });
    expect(blk(s, 'ly1').posts.map((p) => [p.k, p.code])).toEqual([
      ['ly', 'ΛΥ'],
      ['ly_2', 'ΛΥ'],
    ]);
    expect(blk(s, 'dy1')).toEqual(blk(s0, 'dy1'));
    expect(postsOf(s.settings).find((p) => p.k === 'ly')).toMatchObject({ withPost: true, armed: true });
    s = edit(s, 'ly1', { withPost: null });
    expect('withPost' in blk(s, 'ly1')).toBe(false);
  });
  it('«Μπαίνουν και όσοι έχουν πόστο» is not a question of another service', () => {
    const s = edit(fakeState(10), 'th', { withPost: true });
    expect('withPost' in blk(s, 'th')).toBe(false);
  });
  it('one of the two is deleted and comes back; the other stays', () => {
    const s = fakeState(10);
    const del = run(s, { t: 'delBlock', phase: 'sven', id: 'ly1' });
    expect(blk(del, 'ly1')).toMatchObject({ gone: D, hidden: true });
    expect(blk(del, 'ly1').posts[0]).toMatchObject({ gone: D, hidden: true });
    expect(blk(del, 'dy1').hidden).toBeUndefined();
    const back = run(del, { t: 'restoreBlock', phase: 'sven', id: 'ly1' });
    expect(blk(back, 'ly1').hidden).toBeUndefined();
    expect(blk(back, 'ly1').posts[0].gone).toBeUndefined();
  });
  it('the change is one undo, also of data stored with the joint block', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-lydy-'));
    const st = new Store(dir, WASM);
    await st.open();
    const was = JSON.stringify(st.state.settings.blocks);
    const c = { t: 'editBlock', phase: 'sven', id: 'dy1', name: 'Δεκανέας', hrs: {} } as Command;
    const patch = st.commit(apply(st.state, c, ctx).state);
    expect(st.state.settings.blocks.map((b) => b.id).slice(0, 2)).toEqual(['ly1', 'dy1']);
    st.revert(patch);
    expect(JSON.stringify(st.state.settings.blocks)).toBe(was);
  });
});

describe('the commands of an older version', () => {
  it('setLyPost and delBlock with `k` act on the service of the seat', () => {
    const s = fakeState(10);
    const off = run(s, { t: 'setLyPost', phase: 'sven', k: 'dy', hidden: true });
    expect(blk(off, 'dy1')).toMatchObject({ hidden: true });
    expect(blk(off, 'ly1').hidden).toBeUndefined();
    const del = run(s, { t: 'delBlock', phase: 'sven', id: 'ly', k: 'dy' });
    expect(blk(del, 'dy1').gone).toBe(D);
    const back = run(del, { t: 'restoreBlock', phase: 'sven', id: 'ly', k: 'dy' });
    expect(blk(back, 'dy1').gone).toBeUndefined();
    expect(() => run(s, { t: 'delBlock', phase: 'sven', id: 'ly' })).toThrow();
  });
  it('editBlock of the joint block writes the hours of each seat and nothing else', () => {
    const s = edit(fakeState(10), 'ly', { hrs: { ly: '06:00 → 14:00' }, armed: true, hidden: true });
    expect(blk(s, 'ly1').posts[0].hrs).toBe('06:00 → 14:00');
    expect(blk(s, 'ly1')).toMatchObject({ armed: false });
    expect(blk(s, 'dy1').hidden).toBeUndefined();
  });
  it('setCap `ly` sets both; one of them alone keeps the joint mark for an older app', () => {
    let s = run(fakeState(10), { t: 'setCap', pid: 3, key: 'ly', v: 'off' } as Command);
    expect(s.caps['3']).toMatchObject({ ly1: 'Από τον λοχία', dy1: 'Από τον λοχία', ly: 'Από τον λοχία' });
    s = run(s, { t: 'setCap', pid: 3, key: 'dy1', v: 'clear' } as Command);
    expect(s.caps['3']).toMatchObject({ ly1: 'Από τον λοχία', ly: 'Από τον λοχία' });
    expect(s.caps['3'].dy1).toBeUndefined();
  });
});
