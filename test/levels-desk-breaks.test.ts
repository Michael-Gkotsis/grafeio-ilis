// biome-ignore-all format: dense test code, one line per check
// L3.6 part A: a clash BETWEEN areas shows as a broken seat. A desk gives a leave over a day the duty desk had a soldier on a seat:
// after the rows are applied (L3.3a) the seat is listed by `ruleBreaks` and «Σήμερα» has the job; an order `declare` (L3.5a) empties the
// seat itself; a desk that does not own the duties gets the line with no button. Notes keep one shown order on both desks.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/db';
import { applyRemote } from '../src/main/shared/db/remoteApply';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { addDesk, readOrg, type ChangeRow, type DeskArea, type OrgFile } from '../src/core/org';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { noteGroups } from '../src/core/notes/notes';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { Note } from '../src/core/model/records';
import type { OrderDone } from '../src/core/org/orders';
import { OTHER_DESK_SUB, brokenTask } from '../src/renderer/pages/today/model/brokenTask';
import { fakeState } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const D = '2026-12-17';
const D3 = { desk: 'd3', name: '3ο Γραφείο' };
const orgOf = (self: string, areas: DeskArea[]): OrgFile => {
  const r = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '3ο Γραφείο', areas, 'd3');
  if (!r.ok) throw new Error(r.error);
  return { ...r.org, desk: self };
};
const seated = () => ({ ...fakeState(8), guards: { [D]: { th1: 3 } } });
const nav: any = { go() {} };

describe('Part A: a leave of another desk over a filled seat', () => {
  it('applyRemote of a status row: the seat is listed, and «Σήμερα» has the job', async () => {
    const org = orgOf('main', ['status']); // the 3ο Γραφείο owns the statuses, main owns the duties
    const st = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'gi-brk-')), WASM);
    await st.open();
    st.commit(seated());
    st.flush();
    st.setJournal(journalCtxOf(org));
    expect(ruleBreaks(st.state, [D])).toEqual([]);
    const leave = { id: 'st1', pid: 3, type: 'LEAVE', from: '2026-12-16', to: '2026-12-20', kind: 'ΤΑΚΤΙΚΗ' };
    const rows: ChangeRow[] = [{ n: 1, tbl: 'status', key: 'st1', data: JSON.stringify(leave) }];
    expect(applyRemote(st, rows, D3, org)).toEqual({ applied: 1, skipped: 0 });
    const broken = ruleBreaks(st.state, [D]);
    expect(broken.map((b) => [b.date, b.key, b.pid])).toEqual([[D, 'th1', 3]]);
    expect(st.state.guards[D].th1).toBe(3); // the seat stays full: the banner and the job show it
    const job = brokenTask(broken.length, D, nav);
    expect(job).toHaveLength(1);
    expect(job[0].btn).toBe('Άνοιξε τις Θέσεις');
  });
});

describe('Part A: the same through an order «declare»', () => {
  const ctx: Ctx = { today: '2026-12-16', newId: (() => { let n = 0; return () => 'q' + ++n; })() };
  const order = (cmd: Command) => ({ id: 'o1', at: '2026-12-16T09:00', to: 'co-1', toName: '1ος Λόχος', cmd, text: 'Άδεια' });
  it('the order takes the leave AND empties his seats by itself: nothing is left broken', () => {
    const cmd: Command = { t: 'declare', cmd: { type: 'LEAVE', pids: [3], from: '2026-12-16', to: '2026-12-20' } } as never;
    const r = apply(seated(), { t: 'takeOrders', from: 'un-1', fromName: 'Μονάδα', orders: [order(cmd)] }, ctx);
    expect((r.state.ordersIn as OrderDone[])[0]).toMatchObject({ ok: true });
    expect(r.state.statuses.some((s) => s.pid === 3 && s.type === 'LEAVE')).toBe(true);
    expect(ruleBreaks(r.state, [D])).toEqual([]);
    expect(r.state.guards[D]?.th1).toBeUndefined(); // the seat was emptied by `declare` (the plan says so)
  });
});

describe('Part A: a desk that does not own the duties', () => {
  it('the job is a line with no button and the words say who will see it', () => {
    const [t] = brokenTask(2, D, nav, false);
    expect(t.title).toBe('⚠ 2 θέσεις σήμερα σπάνε κανόνα');
    expect(t.sub).toBe(OTHER_DESK_SUB);
    expect(OTHER_DESK_SUB).toBe('Θα το δει το γραφείο υπηρεσιών');
    expect(t.btn).toBe('');
    expect(brokenTask(0, D, nav, false)).toEqual([]);
  });
});

describe('Part A: notes keep one shown order', () => {
  const n = (id: string, at: string, o: Partial<Note> = {}): Note => ({ id, text: id, at, ...o });
  const shown = (l: Note[]) => { const g = noteGroups(l, '2026-12-16'); return [g.due, g.soon, g.rest].map((x) => x.map((y) => y.id)); };
  it('notes of different days: the same groups for every order of the array (two desks)', () => {
    const list = [n('n3', '2026-12-10'), n('n1', '2026-12-11'), n('n2', '2026-12-12'), n('r2', '2026-12-02', { rem: '2026-12-20' }), n('r1', '2026-12-01', { rem: '2026-12-20' }), n('s', '2026-12-03', { star: true })];
    const a = shown(list);
    expect(shown([...list].reverse())).toEqual(a);
    expect(shown([list[2], list[4], list[0], list[5], list[1], list[3]])).toEqual(a);
    expect(a[1]).toEqual(['r1', 'r2']);
    expect(a[2]).toEqual(['s', 'n2', 'n1', 'n3']);
  });
  it('notes of one day keep the order one office showed before L3.6 (the newest added on top)', () => {
    const list = [n('a', '2026-12-10'), n('b', '2026-12-10'), n('c', '2026-12-10')];
    expect(shown(list)[2]).toEqual(['c', 'b', 'a']);
  });
});
