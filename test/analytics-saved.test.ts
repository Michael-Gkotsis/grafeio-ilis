// L25.3: kept analyses: the reader, `chartAuto`, the four commands with their undo, and the database round trip.
//
// Purpose: junk in / clean out, every command, one undo each (through `Store.commit` / `revert`), a bad question
//   and a bad name refused, and an old database with no `analyses` row.
// Does NOT: draw anything (L25.4).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { checkQuery } from '../src/core/analytics/query';
import { readSaved, type SavedAnalysis } from '../src/core/analytics/saved';
import { chartAuto } from '../src/core/analytics/chartAuto';
import { emptyState } from '../src/core/model/state';
import type { Query } from '../src/core/analytics/types';
import type { Command } from '../src/core/commands/types';
import { Store } from '../src/main/db';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
let n = 0;
const ctx = { today: '2026-12-15', newId: () => 'u' + ++n };
const R = { from: '2026-12-01', to: '2026-12-31' };
const Q: Query = { source: 'people', range: R, measure: { kind: 'count' } };
const mk = (o: Partial<SavedAnalysis> = {}): SavedAnalysis => ({
  id: 'a1',
  name: 'Όλοι',
  query: Q,
  chart: 'auto',
  made: '2026-12-10',
  ...o,
});
const run = (s = emptyState(), c: Command) => apply(s, c, ctx);

describe('readSaved', () => {
  it('junk in, clean out, never throws', () => {
    for (const x of [null, undefined, 5, 'x', {}, [null, 3, 'a', [], { id: 1 }], [{ id: 'a', name: 'n' }]])
      expect(readSaved(x)).toEqual([]);
    const bad = { ...mk(), query: { ...Q, source: 'nope' } };
    const noMeasure = { ...mk({ id: 'b' }), query: { ...Q, measure: { kind: 'zzz' } } };
    const badRange = { ...mk({ id: 'c' }), query: { ...Q, range: { from: 'x', to: R.to } } };
    const good = { ...mk({ id: 'd', pin: 2, share: 'above' }), extra: 1, chart: 'weird' };
    expect(readSaved([bad, noMeasure, badRange, good])).toEqual([mk({ id: 'd', pin: 2, share: 'above' })]);
  });
});

describe('chartAuto', () => {
  it('by the groups', () => {
    expect(chartAuto(Q)).toBe('tiles');
    expect(chartAuto({ ...Q, by: [{ field: 'room' }] })).toBe('bars');
    expect(chartAuto({ ...Q, by: [{ field: 'room' }, { field: 'si' }] })).toBe('table');
    const st: Query = { ...Q, source: 'status' };
    expect(chartAuto({ ...st, by: [{ field: 'from', by: 'month' }] })).toBe('line');
    expect(chartAuto({ ...st, by: [{ field: 'from', by: 'weekday' }] })).toBe('bars');
  });
});

describe('commands', () => {
  it('checkQuery refuses a key that is not a field', () => {
    expect(checkQuery(Q)).toBeNull();
    expect(checkQuery({ ...Q, by: [{ field: 'zzz' }] })).toMatch(/Άγνωστο πεδίο/);
  });
  it('save adds, then replaces keeping `made`', () => {
    const a = run(emptyState(), { t: 'saveAnalysis', a: mk({ name: '  Όλοι  ' }) });
    expect(a.state.analyses).toEqual([mk()]);
    expect(a.text).toBe('Αποθήκευση ανάλυσης «Όλοι»');
    expect(a.files).toEqual([]);
    const b = run(a.state, { t: 'saveAnalysis', a: mk({ name: 'Άλλο', made: '2000-01-01', chart: 'bars' }) });
    expect(b.state.analyses).toEqual([mk({ name: 'Άλλο', chart: 'bars', changed: '2026-12-15' })]);
  });
  it('refuses a bad name and a bad query', () => {
    expect(() => run(emptyState(), { t: 'saveAnalysis', a: mk({ name: '   ' }) })).toThrow(/όνομα/);
    expect(() => run(emptyState(), { t: 'saveAnalysis', a: mk({ name: 'x'.repeat(81) }) })).toThrow(/μεγάλο/);
    const q = { ...Q, source: 'zzz' } as unknown as Query;
    expect(() => run(emptyState(), { t: 'saveAnalysis', a: mk({ query: q }) })).toThrow(/σωστή ερώτηση/);
    expect(() => run(emptyState(), { t: 'renameAnalysis', id: 'zz', name: 'x' })).toThrow(/Δεν βρέθηκε/);
  });
  it('rename, delete, copy', () => {
    const s = run(emptyState(), { t: 'saveAnalysis', a: mk({ pin: 1 }) }).state;
    const r = run(s, { t: 'renameAnalysis', id: 'a1', name: 'Νέο' });
    expect(r.state.analyses![0]).toMatchObject({ name: 'Νέο', changed: '2026-12-15', pin: 1 });
    expect(r.text).toBe('Μετονομασία ανάλυσης «Όλοι» σε «Νέο»');
    const c = run(s, { t: 'copyAnalysis', from: mk({ share: 'above', pin: 3 }), name: 'Αντίγραφο' });
    expect(c.text).toBe('Αντιγραφή ανάλυσης «Αντίγραφο»');
    expect(c.state.analyses).toHaveLength(2);
    const copy = c.state.analyses![1];
    expect(copy).toMatchObject({ name: 'Αντίγραφο', share: 'mine', made: '2026-12-15' });
    expect(copy.id).not.toBe('a1');
    expect(copy.pin).toBeUndefined();
    const d = run(s, { t: 'deleteAnalysis', id: 'a1' });
    expect(d.state.analyses).toEqual([]);
    expect(d.text).toBe('Διαγραφή ανάλυσης «Όλοι»');
  });
});

describe('database', () => {
  it('round trip and one undo for each command', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gian-'));
    let st = new Store(dir, WASM);
    await st.open();
    expect(st.state.analyses ?? []).toEqual([]); // a database with no `analyses` row
    const p1 = st.commit(run(st.state, { t: 'saveAnalysis', a: mk() }).state);
    const p2 = st.commit(run(st.state, { t: 'saveAnalysis', a: mk({ id: 'a2', name: 'Δεύτερο' }) }).state);
    const p3 = st.commit(run(st.state, { t: 'renameAnalysis', id: 'a1', name: 'Νέο' }).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.analyses!.map((a) => a.name)).toEqual(['Νέο', 'Δεύτερο']);
    st.revert(p3);
    expect(st.state.analyses!.map((a) => a.name)).toEqual(['Όλοι', 'Δεύτερο']);
    const p4 = st.commit(run(st.state, { t: 'deleteAnalysis', id: 'a2' }).state);
    st.revert(p4);
    expect(st.state.analyses!.map((a) => a.id)).toEqual(expect.arrayContaining(['a1', 'a2']));
    st.revert(p2);
    expect(st.state.analyses!.map((a) => a.id)).toEqual(['a1']);
    st.revert(p1);
    expect(st.state.analyses ?? []).toEqual([]);
    st.close();
  });
});

describe('the commands stay small', () => {
  it('the analysis commands do not bring the engine into the first chunk of the renderer', async () => {
    const { build } = await import('esbuild');
    const r = await build({
      entryPoints: [path.join(__dirname, '../src/core/commands/handlers/analyses.ts')],
      bundle: true,
      write: false,
      metafile: true,
      platform: 'neutral',
      logLevel: 'silent',
    });
    const inputs = Object.keys(r.metafile.inputs).filter((f) => f.includes('core/analytics/'));
    expect(inputs.every((f) => /analytics\/(saved|types|formulaShape)\.ts$/.test(f))).toBe(true);
  });
});
