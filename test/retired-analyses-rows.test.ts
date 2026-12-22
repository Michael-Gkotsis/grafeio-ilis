// The rows `analyses` and `anaDefs` of the removed old «Αναλύσεις» page (frozen data, hard rule 3): the app does not load
// them into the state and never deletes or rewrites them. Only the undo of an action of an older version and a row from an
// older desk write them. Also: an order or a proposal of an older office with a removed command ends in a Greek refusal.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Database } from 'sql.js';
import { Store } from '../src/main/db';
import { emptyPatch } from '../src/main/shared/db/patch';
import { applyChangesFile } from '../src/main/shared/db/applyChanges';
import { applyRemote } from '../src/main/shared/db/remoteApply';
import { addDesk, readOrg } from '../src/core/org';
import { apply } from '../src/shared/commands';
import type { Command } from '../src/core/commands/types';
import { emptyState, type AppState } from '../src/core/model/state';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gi-ret-'));
const dbOf = (st: Store): Database => (st as unknown as { db: Database }).db;
const row = (st: Store, k: string): string | null => {
  const v = dbOf(st).exec('SELECT value FROM kv WHERE key = ?', [k])[0]?.values[0]?.[0];
  return v === undefined ? null : String(v);
};
let n = 0;
const ctx = { today: '2026-12-22', newId: () => 'u' + ++n };
const run = (s: AppState, c: unknown) => apply(s, c as Command, ctx);
const NOTE = { t: 'addNote', note: { text: 'Σημείωση' } };

// odd spacing, an entry of an old shape and junk: a rewrite of any kind would change the text
const ANALYSES = '[{"id":"a1","name":"Παλιά", "query":{"source":"people"}}, {"id":"a2"}, 7]';
const DEFS = '[ {"id":"tile:1","kind":"tile","measure":"cat:total"} ]';

async function seeded(dir = tmp()): Promise<{ st: Store; dir: string }> {
  const first = new Store(dir, WASM);
  await first.open();
  for (const [k, v] of [
    ['analyses', ANALYSES],
    ['anaDefs', DEFS],
  ])
    dbOf(first).run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [k, v]);
  first.commit(run(first.state, NOTE).state); // writes the file
  first.close();
  const st = new Store(dir, WASM);
  await st.open();
  return { st, dir };
}

describe('the rows of the old «Αναλύσεις» page', () => {
  it('a database with them opens; a command and its undo leave both byte for byte', async () => {
    const { st, dir } = await seeded();
    expect(st.state).not.toHaveProperty('analyses');
    expect(st.state).not.toHaveProperty('anaDefs');
    const patch = st.commit(run(st.state, NOTE).state);
    st.revert(patch);
    st.commit({ ...emptyState(), settings: st.state.settings }); // a fresh state (new ΕΣΣΟ) does not delete them either
    expect([row(st, 'analyses'), row(st, 'anaDefs')]).toEqual([ANALYSES, DEFS]);
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('an undo step of the old version still puts the old entry back and keeps the others', async () => {
    const { st, dir } = await seeded();
    const old = { id: 'a3', name: 'Σβησμένη' };
    // the old `deleteAnalysis` of «a3»: undo puts it back; the old `saveAnalysis` of «a2» as new: undo takes it out
    const patch = { ...emptyPatch(), kvd: [{ key: 'analyses', put: [['a3', old] as [string, unknown]], del: ['a2'] }] };
    st.revert(patch);
    const now = JSON.parse(row(st, 'analyses')!) as { id?: string }[];
    expect(now.map((e) => e.id)).toEqual(['a1', undefined, 'a3']); // the junk entry stays too
    expect(now.at(-1)).toEqual(old);
    expect(row(st, 'anaDefs')).toBe(DEFS);
    expect(st.state).not.toHaveProperty('analyses');
    st.setJournal({ office: 'office-1', desk: 'main' }, {}); // with the change list on, the put-back entry is journaled
    st.revert({ ...emptyPatch(), kvd: [{ key: 'analyses', put: [['a4', { id: 'a4' }]], del: [] }] });
    const journaled = dbOf(st)
      .exec("SELECT key FROM journal WHERE tbl = 'kv'")[0]
      ?.values.map((v) => v[0]);
    expect(journaled).toContain('analyses|a4');
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('a journal row of an older desk is applied with no error (live desk and package of changes)', async () => {
    const { st, dir } = await seeded();
    const added = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '2ο Γραφείο', ['people'], 'd2');
    if (!added.ok) throw new Error(added.error);
    const rows = [{ n: 1, desk: 'd2', area: 'notes', tbl: 'kv', key: 'analyses|a9', data: '{"id":"a9"}' }];
    st.setJournal({ office: 'office-1', desk: 'main', desks: true }, {});
    expect(() => applyRemote(st, rows, { desk: 'd2', name: '2ο Γραφείο' }, added.org)).not.toThrow();
    expect(st.state).not.toHaveProperty('analyses');
    expect(row(st, 'anaDefs')).toBe(DEFS);
    st.close();
    expect(await applyChangesFile(WASM, path.join(dir, 'ilh.db'), rows as never)).toBeNull();
    const again = new Store(dir, WASM);
    await again.open();
    expect(row(again, 'analyses')).toContain('"a9"');
    expect(row(again, 'anaDefs')).toBe(DEFS);
    again.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('a removed command from an older office', () => {
  const GONE = 'Αυτή η αλλαγή δεν υπάρχει πια σε αυτή την έκδοση της εφαρμογής.';
  const names = [
    'saveAnalysis',
    'renameAnalysis',
    'deleteAnalysis',
    'copyAnalysis',
    'takeSharedAnalyses',
    'saveDef',
    'deleteDef',
    'moveDef',
    'setFollow',
    'setTile',
  ];

  it('as an order: written as not done, with the reason in Greek', () => {
    const orders = names.map((t, i) => ({
      id: 'o' + i,
      at: '2026-12-22T10:00',
      to: 'co',
      toName: 'Λ',
      cmd: { t },
      text: t,
    }));
    const r = run(emptyState(), { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders });
    expect(r.state.ordersIn!.map((d) => [d.ok, d.why])).toEqual(names.map(() => [false, GONE]));
  });

  it('as a proposal: «Ναι» is refused in Greek, «Όχι» works', () => {
    const proposals = [
      { id: 'p1', at: '2026-12-22T10:00', desk: 'd2', to: 'main', cmd: { t: 'saveAnalysis' }, why: 'x', text: 'x' },
    ];
    const s = { ...emptyState(), proposals } as unknown as AppState;
    expect(() => run(s, { t: 'answerProposal', id: 'p1', yes: true })).toThrow('Δεν γίνεται πια: ' + GONE);
    expect(run(s, { t: 'answerProposal', id: 'p1', yes: false, why: 'Όχι' }).state.proposals![0].answer).toBeTruthy();
  });
});
