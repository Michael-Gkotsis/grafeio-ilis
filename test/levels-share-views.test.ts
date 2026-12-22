// biome-ignore-all format: dense test code, one line per check
// Saved views shared with the other desks and the offices below: the pure rules, the desk guard, the answer field and what a
// company applies. An answer of an older office above may also carry `analyses`: the field is ignored.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply } from '../src/shared/commands';
import type { Command } from '../src/core/commands/types';
import { canChange, deskOf, downList, DOWN_MAX, shareChoices, shownKept, viewRefusal } from '../src/core/tableview/viewShare';
import { NO_NEW_VIEWS, sameShared, sharedOf, sharedSig, stampShared } from '../src/core/org/viewsShared';
import { addDesk, answerJson, markAnswered, readAnswer, readOrg, type OrgFile } from '../src/core/org';
import { emptyState } from '../src/core/model/state';
import { READY_VIEWS } from '../src/core/tableview/ready';
import type { SavedView } from '../src/core/tableview/savedView';
import { setDeskOrg, viewGuard } from '../src/main/app/deskGuard';
import { makeAnswer, readAnswerBytes, takeAnswerBytes, viewsWaiting, type AnswerEnv } from '../src/main/features/org/receipts';
import { pollFolderAsync } from '../src/main/features/org/service';

vi.mock('electron', () => ({ ipcMain: { handle: () => {} }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

let n = 0;
const ctx = { today: '2026-12-22', newId: () => 'u' + ++n };
const mk = (o: Partial<SavedView> = {}): SavedView => ({ id: 'v1', name: 'Πίνακας', def: READY_VIEWS[0].def, at: '2026-12-01', share: 'mine', ...o });
const run = (s = emptyState(), c: Command) => apply(s, c, ctx);
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const company = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
const from = { office: 'un-1', name: 'Μονάδα' };

afterEach(() => setDeskOrg(null));

describe('who sees a view', () => {
  it('a desk sees its own, the shared ones and those from above', () => {
    const list = [mk({ id: 'a' }), mk({ id: 'b', desk: 'd2' }), mk({ id: 'c', desk: 'd2', share: 'desks' }), mk({ id: 'd', from })];
    expect(shownKept(list, 'main', true).map((v) => v.id)).toEqual(['a', 'c', 'd']);
    expect(shownKept(list, 'd2', true).map((v) => v.id)).toEqual(['b', 'c', 'd']);
    expect(shownKept(list, 'main', false)).toEqual(list); // a copy shows all
    expect(list.map((v) => canChange(v, 'main'))).toEqual([true, false, false, false]);
    expect(deskOf(list[0])).toBe('main');
  });
  it('shareChoices: none for a company alone', () => {
    expect(shareChoices(false, false)).toEqual([]);
    expect(shareChoices(true, false).map((c) => c.id)).toEqual(['mine', 'desks']);
    expect(shareChoices(false, true).map((c) => c.id)).toEqual(['mine', 'down']);
    expect(shareChoices(true, true).map((c) => c.id)).toEqual(['mine', 'desks', 'down']);
  });
  it('downList: only share down, never from above, at most 50, none too big', () => {
    expect(downList([mk({ id: 'a' }), mk({ id: 'b', share: 'down' })]).map((v) => v.id)).toEqual(['b']);
    expect(downList(undefined)).toEqual([]);
    expect(downList(Array.from({ length: 70 }, (_, i) => mk({ id: 'x' + i, share: 'down' })))).toHaveLength(DOWN_MAX);
    expect(downList([mk({ share: 'down', name: 'x'.repeat(60_000) })])).toEqual([]);
    expect(downList([mk({ share: 'down', from })])).toEqual([]);
  });
  it('stampShared / sameShared: prefixed ids, no desk; the order of the keys does not count', () => {
    const st = stampShared('un-1', 'Μονάδα', [mk({ id: 'a', share: 'down', desk: 'd2' })]);
    expect(st).toEqual([{ ...mk({ id: 'un-1:a' }), from }]);
    const swapped = JSON.parse(JSON.stringify(st.map((v) => Object.fromEntries(Object.entries(v).reverse()))));
    expect(sameShared(st, swapped)).toBe(true);
    expect(sameShared(st, [])).toBe(false);
    expect(sharedSig([])).toBe('');
    expect(sharedSig(st)).toMatch(/^[0-9a-f]{8}$/);
    expect(sharedSig(swapped)).toBe(sharedSig(st));
  });
});

describe('the desk guard', () => {
  const org = (self: string): OrgFile => {
    const r = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '2ο Γραφείο', ['people'], 'd2');
    if (!r.ok) throw new Error(r.error);
    return { ...r.org, desk: self };
  };
  const prev = { ...emptyState(), tableViews: [mk({ id: 'mine' }), mk({ id: 'theirs', desk: 'd2', share: 'desks' }), mk({ id: 'f', from })] };
  const edit = (id: string) => ({ ...prev, tableViews: prev.tableViews.map((v) => (v.id === id ? { ...v, name: 'Άλλο' } : v)) });
  it('refuses a change of another desk and of a view from above, with «προβολή»', () => {
    expect(viewGuard(prev, { ...prev, tableViews: [] })).toBe('');
    setDeskOrg(org('main'));
    expect(viewGuard(prev, edit('mine'))).toBe('');
    expect(viewGuard(prev, edit('theirs'))).toBe('Αυτή την προβολή την αλλάζει το 2ο Γραφείο.');
    expect(viewGuard(prev, edit('f'))).toContain('ήρθε από');
    expect(viewGuard(prev, edit('f'))).toContain('προβολή');
  });
  it('viewRefusal is pure and also judges a removal', () => {
    expect(viewRefusal([mk({ desk: 'd2' })], [], 'main', { d2: 'Β' })).toBe('Αυτή την προβολή την αλλάζει το Β.');
  });
});

describe('takeSharedViews', () => {
  it('replaces only that office, refuses no change, an empty list removes', () => {
    const s0 = { ...emptyState(), tableViews: [mk({ id: 'own' })] };
    const r1 = run(s0, { t: 'takeSharedViews', from, list: [mk({ id: 'a', share: 'down', desk: 'd2' }), mk({ id: 'b', share: 'down' })] });
    expect(r1.state.tableViews!.map((v) => v.id)).toEqual(['own', 'un-1:a', 'un-1:b']);
    expect(r1.state.tableViews![1]).toMatchObject({ share: 'mine', from });
    expect(r1.state.tableViews![1].desk).toBeUndefined();
    expect(r1.text).toBe('Προβολές από «Μονάδα»: 2');
    expect(() => run(r1.state, { t: 'takeSharedViews', from, list: [mk({ id: 'a', share: 'down', desk: 'd2' }), mk({ id: 'b', share: 'down' })] })).toThrow(NO_NEW_VIEWS);
    expect(run(r1.state, { t: 'takeSharedViews', from, list: [] }).state.tableViews!.map((v) => v.id)).toEqual(['own']);
  });
});

describe('the answer file', () => {
  const meta = { v: 1 as const, kind: 'answer' as const, from: unit, to: company, at: '2026-12-22T10:00:00', appVersion: 't' };
  const said = { seq: null, needFull: true };
  const views = [mk({ share: 'down' })];
  it('views round trip; an absent field differs from an empty list; an old `analyses` field is ignored', () => {
    const got = readAnswerBytes(makeAnswer(Object.assign(answerJson(meta, said, [], { views }), { analyses: [{ id: 'a' }] })));
    expect(got?.views).toEqual(views);
    expect(got).not.toHaveProperty('analyses');
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said, [], { views: [] })))?.views).toEqual([]);
    expect('views' in answerJson(meta, said)).toBe(false);
    expect(readAnswer({ ...answerJson(meta, said), views: 'x' })?.views).toBeUndefined();
  });
  it('a company applies the list only when it changed; an older unit changes nothing', async () => {
    const org: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
    let state = emptyState();
    const calls: number[] = [];
    const env: AnswerEnv = {
      head: async () => ({ base: 'b', next: 1 }),
      prune: () => {},
      heldViews: (office) => sharedOf(state.tableViews ?? [], office),
      views: (f, list) => {
        calls.push(list.length);
        try { state = run(state, { t: 'takeSharedViews', from: f, list }).state; } catch (e) { return { ok: false, error: (e as Error).message }; }
        return { ok: true };
      },
    };
    const take = (v?: SavedView[]) => takeAnswerBytes(org, makeAnswer(answerJson(meta, said, [], v ? { views: v } : {})), env);
    await take(views);
    expect(state.tableViews!.map((v) => v.id)).toEqual(['un-1:v1']);
    await take(views);
    await take(undefined);
    expect(calls).toEqual([1]);
    expect(state.tableViews).toHaveLength(1);
    await take([]);
    expect(calls).toEqual([1, 0]);
    expect(state.tableViews).toHaveLength(0);
  });
});

describe('a changed list reaches an office below with no new package', () => {
  const child = { ...company, seq: { base: 'b', n: 3 }, answered: { at: '2026-12-22T09:00:00', place: 'folder' as const, base: 'b', n: 3 } };
  const orgOf = (): OrgFile => ({ self: unit, children: [{ ...child }], remindDays: 1 });
  it('an org file with the old `an` mark still opens', () => {
    const old = { ...orgOf(), children: [{ ...child, answered: { ...child.answered, an: '0123abcd' } }] };
    expect(readOrg(JSON.parse(JSON.stringify(old)), () => 'x').children[0].answered?.an).toBe('0123abcd');
  });
  it('the org file keeps the mark; viewsWaiting follows it', () => {
    const views = [mk({ share: 'down' })];
    expect(viewsWaiting(orgOf(), [])).toEqual([]);
    expect(viewsWaiting(orgOf(), views)).toEqual([company.id]);
    const marked = markAnswered(orgOf(), company.id, 'folder', '2026-12-22T10:00:00', '', sharedSig(views));
    expect(readOrg(JSON.parse(JSON.stringify(marked)), () => 'x').children[0].answered?.vw).toBe(sharedSig(views));
    expect(viewsWaiting(marked, views)).toEqual([]);
    expect(viewsWaiting(marked, [])).toEqual([company.id]); // unshare
  });
  it('the poll writes ONE answer with the new list, then none until it changes', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gisv-'));
    const env = { dataDir: dir } as never;
    let list = [mk({ share: 'down' })];
    const out = { at: () => '2026-12-22T10:00:00', appVersion: 't', orders: () => [], views: () => list };
    const poll = (org: OrgFile, at = out.at) => pollFolderAsync(env, org, dir, (async () => null) as never, undefined, { ...out, at });
    const r1 = await poll(orgOf());
    expect(readAnswerBytes(fs.readFileSync(r1.answered[0]))?.views).toEqual(list);
    const r2 = await poll(r1.org);
    expect(r2.answered).toEqual([]);
    list = [];
    const r3 = await poll(r2.org, () => '2026-12-22T10:05:00');
    expect(readAnswerBytes(fs.readFileSync(r3.answered[0]))?.views).toEqual([]);
    expect((await poll(r3.org)).answered).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
