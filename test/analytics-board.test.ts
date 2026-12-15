// L25.6: the board of «Αναλύσεις»: `wide` is kept by the reader, `setBoard` orders, clears, adds ready questions, refuses a ninth card and is one undo.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { READY, questionQuery } from '../src/core/analytics/questions';
import { BOARD_MAX, readSaved, type SavedAnalysis } from '../src/core/analytics/saved';
import { emptyState } from '../src/core/model/state';
import type { Query } from '../src/core/analytics/types';
import type { Command } from '../src/core/commands/types';
import { Store } from '../src/main/db';
import { boardCards } from '../src/renderer/pages/analyses/model/board';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
let n = 0;
const ctx = { today: '2026-12-15', newId: () => 'u' + ++n };
const Q: Query = { source: 'people', range: { from: '2026-12-01', to: '2026-12-31' }, measure: { kind: 'count' } };
const mk = (id: string, o: Partial<SavedAnalysis> = {}): SavedAnalysis => ({
  id,
  name: 'Ανάλυση ' + id,
  query: Q,
  chart: 'auto',
  made: '2026-12-10',
  ...o,
});
const withList = (list: SavedAnalysis[]) => ({ ...emptyState(), analyses: list });
const run = (s: ReturnType<typeof emptyState>, c: Command) => apply(s, c, ctx);

describe('readSaved and wide', () => {
  it('keeps wide only when it is true', () => {
    const out = readSaved([mk('a', { pin: 1, wide: true }), { ...mk('b'), wide: 'yes' }, { ...mk('c'), wide: false }]);
    expect(out.map((a) => a.wide)).toEqual([true, undefined, undefined]);
  });
});

describe('setBoard', () => {
  it('pins in the given order, sets wide, and clears every other analysis', () => {
    const s = withList([mk('a', { pin: 1, wide: true }), mk('b', { pin: 2 }), mk('c'), mk('d')]);
    const r = run(s, {
      t: 'setBoard',
      cards: [
        { id: 'd', wide: false },
        { id: 'b', wide: true },
      ],
    });
    const by = Object.fromEntries(r.state.analyses!.map((a) => [a.id, a]));
    expect(by.d).toMatchObject({ pin: 1 });
    expect(by.d.wide).toBeUndefined();
    expect(by.b).toMatchObject({ pin: 2, wide: true });
    expect(by.a.pin).toBeUndefined();
    expect(by.a.wide).toBeUndefined();
    expect(by.c.pin).toBeUndefined();
    expect(r.text).toBe('Πίνακας ελέγχου: 2 κάρτες');
    expect(r.files).toEqual([]);
    expect(boardCards(r.state.analyses!).map((a) => a.id)).toEqual(['d', 'b']);
  });
  it('keeps ready questions first, with new ids, share mine and today, in the place of their key', () => {
    const q = READY[0];
    const add = [{ key: 'new:' + q.id, name: q.title, query: questionQuery(q, ctx.today), chart: q.chart }];
    const r = run(withList([mk('a')]), {
      t: 'setBoard',
      cards: [
        { id: 'a', wide: false },
        { id: 'new:' + q.id, wide: true },
      ],
      add,
    });
    const list = r.state.analyses!;
    expect(list).toHaveLength(2);
    const fresh = list.find((a) => a.id !== 'a')!;
    expect(fresh).toMatchObject({ name: q.title, share: 'mine', made: ctx.today, pin: 2, wide: true });
    expect(fresh.id).toMatch(/^an/);
  });
  it('refuses more than 8 cards and an unknown card', () => {
    const list = Array.from({ length: BOARD_MAX + 1 }, (_, i) => mk('x' + i));
    expect(() => run(withList(list), { t: 'setBoard', cards: list.map((a) => ({ id: a.id, wide: false })) })).toThrow(
      /8 κάρτες/,
    );
    expect(() => run(withList([mk('a')]), { t: 'setBoard', cards: [{ id: 'zz', wide: false }] })).toThrow(
      /Δεν βρέθηκε/,
    );
    expect(() =>
      run(withList([mk('a')]), {
        t: 'setBoard',
        cards: [
          { id: 'a', wide: false },
          { id: 'a', wide: true },
        ],
      }),
    ).toThrow(/Δεν βρέθηκε/);
  });
  it('an empty board clears every pin', () => {
    const r = run(withList([mk('a', { pin: 1, wide: true })]), { t: 'setBoard', cards: [] });
    expect(r.state.analyses).toEqual([mk('a')]);
    expect(r.text).toBe('Πίνακας ελέγχου: 0 κάρτες');
  });
  it('one undo restores the pins and removes the kept ready question', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gib-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(run(st.state, { t: 'saveAnalysis', a: mk('a', { pin: 1 }) }).state);
    const q = READY[1];
    const cmd: Command = {
      t: 'setBoard',
      cards: [
        { id: 'new:' + q.id, wide: true },
        { id: 'a', wide: false },
      ],
      add: [{ key: 'new:' + q.id, name: q.title, query: questionQuery(q, ctx.today), chart: q.chart }],
    };
    const patch = st.commit(run(st.state, cmd).state);
    expect(st.state.analyses).toHaveLength(2);
    st.revert(patch);
    expect(st.state.analyses).toEqual([mk('a', { pin: 1 })]);
    st.close();
  });
});
