// biome-ignore-all format: dense test code, one line per check
// L3.9: kept analyses shared with the other desks and the offices below: the reader, the pure rules, the commands, the desk guard,
// and the answer file that carries them down (company applies only a change).
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply } from '../src/shared/commands';
import { readSaved } from '../src/core/analytics/saved';
import { analysisRefusal, canChange, deskOf, downList, DOWN_MAX, shareChoices, shownKept } from '../src/core/analytics/share';
import { NO_NEW_SHARED, sameShared, sharedOf, sharedSig, stampShared } from '../src/core/org/analysesShared';
import type { Query, SavedAnalysis } from '../src/core/analytics/types';
import { addDesk, answerJson, markAnswered, readAnswer, readOrg, type OrgFile } from '../src/core/org';
import type { Command } from '../src/core/commands/types';
import { emptyState } from '../src/core/model/state';
import { analysisGuard, setDeskOrg } from '../src/main/app/deskGuard';
import { analysesWaiting, makeAnswer, readAnswerBytes, takeAnswerBytes, type AnswerEnv } from '../src/main/features/org/receipts';
import { pollFolderAsync } from '../src/main/features/org/service';
import { keptMark } from '../src/renderer/pages/analyses/model/keptView';

vi.mock('electron', () => ({ ipcMain: { handle: () => {} }, app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' } }));

const R = { from: '2026-12-01', to: '2026-12-31' };
const Q: Query = { source: 'people', range: R, measure: { kind: 'count' } };
let n = 0;
const ctx = { today: '2026-12-16', newId: () => 'u' + ++n };
const mk = (o: Partial<SavedAnalysis> = {}): SavedAnalysis => ({ id: 'a1', name: 'Δύναμη', query: Q, chart: 'auto', made: '2026-12-10', ...o });
const run = (s = emptyState(), c: Command) => apply(s, c, ctx);
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const company = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };

afterEach(() => setDeskOrg(null));

describe('the reader', () => {
  it('keeps the new share values, desk and from; old entries read as before', () => {
    const e = [mk({ share: 'desks', desk: 'd2' }), mk({ id: 'b', share: 'down' }), mk({ id: 'c', share: 'above' }), mk({ id: 'd', from: { office: 'un-1', name: 'Μονάδα' } })];
    expect(readSaved(JSON.parse(JSON.stringify(e)))).toEqual(e);
    const old = readSaved([mk(), { ...mk({ id: 'z' }), share: 'junk', desk: 5, from: { office: '' } }]);
    expect(old.map((a) => [a.share, a.desk, a.from, deskOf(a)])).toEqual([[undefined, undefined, undefined, 'main'], [undefined, undefined, undefined, 'main']]);
  });
});

describe('the pure rules', () => {
  const mine = mk({ id: 'm' }), other = mk({ id: 'o', desk: 'd2' }), shared = mk({ id: 's', desk: 'd2', share: 'desks' });
  const down = mk({ id: 'dn', desk: 'd2', share: 'down' }), from = mk({ id: 'f', from: { office: 'un-1', name: 'Μονάδα' } });
  const all = [mine, other, shared, down, from];
  it('shownKept: own office = this desk + shared + from; a copy shows all', () => {
    expect(shownKept(all, 'main', true).map((a) => a.id)).toEqual(['m', 's', 'dn', 'f']);
    expect(shownKept(all, 'd2', true).map((a) => a.id)).toEqual(['o', 's', 'dn', 'f']);
    expect(shownKept(all, 'main', false)).toEqual(all);
  });
  it('canChange: only an own-desk entry that did not come from above', () => {
    expect([mine, other, shared, from].map((a) => canChange(a, 'main'))).toEqual([true, false, false, false]);
  });
  it('shareChoices: none for a company alone', () => {
    expect(shareChoices(false, false)).toEqual([]);
    expect(shareChoices(true, false).map((c) => c.id)).toEqual(['mine', 'desks']);
    expect(shareChoices(false, true).map((c) => c.id)).toEqual(['mine', 'down']);
    expect(shareChoices(true, true).map((c) => c.id)).toEqual(['mine', 'desks', 'down']);
  });
  it('downList: only share down, never from, at most 50, none too big', () => {
    expect(downList(all).map((a) => a.id)).toEqual(['dn']);
    expect(downList(undefined)).toEqual([]);
    const many = Array.from({ length: 70 }, (_, i) => mk({ id: 'x' + i, share: 'down' }));
    expect(downList(many)).toHaveLength(DOWN_MAX);
    expect(downList([mk({ share: 'down', name: 'x'.repeat(60_000) })])).toEqual([]);
    expect(downList([mk({ share: 'down', from: { office: 'u', name: 'U' } })])).toEqual([]);
  });
  it('stampShared / sameShared ignore the order of the keys', () => {
    const st = stampShared('un-1', 'Μονάδα', [mk({ id: 'a', share: 'down', pin: 2, desk: 'd2' })]);
    expect(st).toEqual([{ ...mk({ id: 'un-1:a' }), share: 'mine', from: { office: 'un-1', name: 'Μονάδα' } }]);
    const swapped = JSON.parse(JSON.stringify(st.map((a) => Object.fromEntries(Object.entries(a).reverse()))));
    expect(sameShared(st, swapped)).toBe(true);
    expect(sameShared(st, [])).toBe(false);
    expect(sharedOf([mine, ...st], 'un-1')).toEqual(st);
  });
  it('keptMark names the desk or the office', () => {
    expect(keptMark(mine, 'main', {})).toBe('');
    expect(keptMark(other, 'main', { d2: '2ο Γραφείο' })).toBe('από το 2ο Γραφείο');
    expect(keptMark(from, 'main', {})).toBe('από Μονάδα');
  });
});

describe('the commands', () => {
  it('save keeps share and desk; a save over an entry from above is refused; copy makes an own entry', () => {
    const s1 = run(emptyState(), { t: 'saveAnalysis', a: mk({ share: 'down', desk: 'd2' }) }).state;
    expect(s1.analyses?.[0]).toMatchObject({ share: 'down', desk: 'd2' });
    const s2 = run(s1, { t: 'saveAnalysis', a: mk({ share: 'mine', desk: 'main' }) }).state; // a save never moves it to another desk
    expect(s2.analyses?.[0]).toMatchObject({ share: 'mine', desk: 'd2' });
    expect(() => run(emptyState(), { t: 'saveAnalysis', a: mk({ from: { office: 'u', name: 'U' } }) })).toThrow();
    const s3 = run(emptyState(), { t: 'takeSharedAnalyses', from: { office: 'un-1', name: 'Μονάδα' }, list: [mk({ share: 'down' })] }).state;
    const f = s3.analyses![0];
    expect(() => run(s3, { t: 'renameAnalysis', id: f.id, name: 'Άλλο' })).toThrow();
    expect(() => run(s3, { t: 'deleteAnalysis', id: f.id })).toThrow();
    expect(() => run(s3, { t: 'saveAnalysis', a: { ...f, name: 'X' } })).toThrow();
    const c = run(s3, { t: 'copyAnalysis', from: f, name: 'Δική μου', desk: 'd2' }).state.analyses!.at(-1)!;
    expect(c).toMatchObject({ name: 'Δική μου', share: 'mine', desk: 'd2' });
    expect(c.from).toBeUndefined();
    expect(c.id).not.toBe(f.id);
  });
  it('rename can change the share', () => {
    const s = run(emptyState(), { t: 'saveAnalysis', a: mk() }).state;
    expect(run(s, { t: 'renameAnalysis', id: 'a1', name: 'Νέο', share: 'desks' }).state.analyses?.[0]).toMatchObject({ name: 'Νέο', share: 'desks' });
    expect(run(s, { t: 'renameAnalysis', id: 'a1', name: 'Δύναμη', share: 'down' }).text).toBe('Αλλαγή κοινής χρήσης της ανάλυσης «Δύναμη»');
    expect(run(s, { t: 'renameAnalysis', id: 'a1', name: 'Νέο', share: 'down' }).text).toBe('Μετονομασία ανάλυσης «Δύναμη» σε «Νέο»');
  });
  it('takeSharedAnalyses replaces only that office, prefixes ids, refuses no change, one undo', () => {
    const own = mk({ id: 'own' }), otherOffice = stampShared('un-2', 'Άλλη', [mk({ id: 'k' })])[0];
    const s0 = { ...emptyState(), analyses: [own, otherOffice] };
    const from = { office: 'un-1', name: 'Μονάδα' };
    const r1 = run(s0, { t: 'takeSharedAnalyses', from, list: [mk({ id: 'a' }), mk({ id: 'b' })] });
    expect(r1.state.analyses!.map((a) => a.id)).toEqual(['own', 'un-2:k', 'un-1:a', 'un-1:b']);
    const r2 = run(r1.state, { t: 'takeSharedAnalyses', from, list: [mk({ id: 'b', name: 'Νέο όνομα' })] });
    expect(r2.state.analyses!.map((a) => a.id)).toEqual(['own', 'un-2:k', 'un-1:b']);
    expect(() => run(r2.state, { t: 'takeSharedAnalyses', from, list: [mk({ id: 'b', name: 'Νέο όνομα' })] })).toThrow(NO_NEW_SHARED);
    expect(run(r2.state, { t: 'takeSharedAnalyses', from, list: [] }).state.analyses!.map((a) => a.id)).toEqual(['own', 'un-2:k']); // «unshare»
  });
});

describe('the desk guard', () => {
  const orgOf = (self: string): OrgFile => {
    const r = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '2ο Γραφείο', ['people'], 'd2');
    if (!r.ok) throw new Error(r.error);
    return { ...r.org, desk: self };
  };
  const prev = { ...emptyState(), analyses: [mk({ id: 'mine' }), mk({ id: 'theirs', desk: 'd2', share: 'desks' }), ...stampShared('un-1', 'Μονάδα', [mk({ id: 'f' })])] };
  it('with no desks nothing is judged', () => {
    expect(analysisGuard(prev, { ...prev, analyses: [] })).toBe('');
  });
  it('refuses a change or a delete of another desk entry and of an entry from above; allows its own', () => {
    setDeskOrg(orgOf('main'));
    const edit = (id: string, o: Partial<SavedAnalysis>) => ({ ...prev, analyses: prev.analyses.map((a) => (a.id === id ? { ...a, ...o } : a)) });
    expect(analysisGuard(prev, edit('mine', { name: 'Άλλο' }))).toBe('');
    expect(analysisGuard(prev, edit('theirs', { name: 'Άλλο' }))).toBe('Αυτή την ανάλυση την αλλάζει το 2ο Γραφείο.');
    expect(analysisGuard(prev, { ...prev, analyses: prev.analyses.filter((a) => a.id !== 'theirs') })).toContain('2ο Γραφείο');
    expect(analysisGuard(prev, edit('un-1:f', { name: 'Άλλο' }))).toContain('ήρθε από');
    expect(analysisGuard(prev, { ...prev, analyses: [...prev.analyses, mk({ id: 'new' })] })).toBe('');
    setDeskOrg(orgOf('d2'));
    expect(analysisGuard(prev, edit('mine', { name: 'Άλλο' }))).toContain('Κύριο γραφείο');
  });
  it('analysisRefusal is pure', () => {
    expect(analysisRefusal([mk({ desk: 'd2' })], [], 'main', { d2: 'Β' })).toBe('Αυτή την ανάλυση την αλλάζει το Β.');
  });
});

describe('the answer file', () => {
  const meta = { v: 1 as const, kind: 'answer' as const, from: unit, to: company, at: '2026-12-16T10:00:00', appVersion: 't' };
  const said = { seq: null, needFull: true };
  it('an answer with analyses round trips; absent field differs from an empty list', () => {
    const list = [mk({ share: 'down' })];
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said, [], list)))?.analyses).toEqual(list);
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said, [], [])))?.analyses).toEqual([]);
    expect(readAnswerBytes(makeAnswer(answerJson(meta, said)))?.analyses).toBeUndefined();
    expect('analyses' in answerJson(meta, said)).toBe(false);
    expect(readAnswer({ ...answerJson(meta, said), analyses: 'x' })?.analyses).toBeUndefined();
  });
  it('the company applies the list only when it changed', async () => {
    const org: OrgFile = { self: company, parent: unit, children: [], remindDays: 1 };
    let state = emptyState();
    const calls: number[] = [];
    const env: AnswerEnv = {
      head: async () => ({ base: 'b', next: 1 }),
      prune: () => {},
      heldFrom: (office) => sharedOf(state.analyses ?? [], office),
      analyses: (from, list) => {
        calls.push(list.length);
        try { state = run(state, { t: 'takeSharedAnalyses', from, list }).state; } catch (e) { return { ok: false, error: (e as Error).message }; }
        return { ok: true };
      },
    };
    const take = (analyses?: SavedAnalysis[]) => takeAnswerBytes(org, makeAnswer(answerJson(meta, said, [], analyses)), env);
    await take([mk({ share: 'down' })]);
    expect(state.analyses?.map((a) => a.id)).toEqual(['un-1:a1']);
    await take([mk({ share: 'down' })]); // same list: no call
    await take(undefined); // an older unit: nothing changes
    expect(calls).toEqual([1]);
    expect(state.analyses).toHaveLength(1);
    await take([]); // an empty list removes the old ones
    expect(calls).toEqual([1, 0]);
    expect(state.analyses).toHaveLength(0);
  });
});

describe('a changed list reaches an office below with no new package (real-app find, L3.9)', () => {
  const child = { ...company, seq: { base: 'b', n: 3 }, answered: { at: '2026-12-16T09:00:00', place: 'folder' as const, base: 'b', n: 3 } };
  const orgOf = (an?: string): OrgFile => ({ self: unit, children: [{ ...child, answered: { ...child.answered, ...(an && { an }) } }], remindDays: 1 });
  it('sharedSig: empty list = "", same list in another key order = same mark; the org file keeps the mark', () => {
    expect(sharedSig([])).toBe('');
    const a = mk({ share: 'down' });
    expect(sharedSig([a])).toMatch(/^[0-9a-f]{8}$/);
    expect(sharedSig([JSON.parse(JSON.stringify({ share: a.share, ...a }))])).toBe(sharedSig([a]));
    expect(sharedSig([mk({ share: 'down', name: 'Άλλο' })])).not.toBe(sharedSig([a]));
    const marked = markAnswered(orgOf(), company.id, 'folder', '2026-12-16T10:00:00', sharedSig([a]));
    expect(readOrg(JSON.parse(JSON.stringify(marked)), () => 'x').children[0].answered?.an).toBe(sharedSig([a]));
    expect(markAnswered(orgOf(), company.id, 'folder', '2026-12-16T10:00:00').children[0].answered).not.toHaveProperty('an');
  });
  it('analysesWaiting: an office whose last answer carried another list; none with no list and no mark', () => {
    const list = [mk({ share: 'down' })];
    expect(analysesWaiting(orgOf(), [])).toEqual([]);
    expect(analysesWaiting(orgOf(), list)).toEqual([company.id]);
    expect(analysesWaiting(orgOf(sharedSig(list)), list)).toEqual([]);
    expect(analysesWaiting(orgOf(sharedSig(list)), [])).toEqual([company.id]); // unshare
    expect(analysesWaiting({ ...orgOf(), children: [{ ...company }] }, list)).toEqual([]); // never answered: its package brings the answer
  });
  it('the poll writes ONE answer with the new list, then none until the list changes again', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l39-'));
    const env = { dataDir: dir } as never;
    let list = [mk({ share: 'down' })];
    const out = { at: () => '2026-12-16T10:00:00', appVersion: 't', orders: () => [], analyses: () => list };
    const r1 = await pollFolderAsync(env, orgOf(), dir, (async () => null) as never, undefined, out);
    expect(r1.answered).toHaveLength(1);
    expect(readAnswerBytes(fs.readFileSync(r1.answered[0]))?.analyses).toEqual(list);
    const r2 = await pollFolderAsync(env, r1.org, dir, (async () => null) as never, undefined, out);
    expect(r2.answered).toEqual([]);
    list = [];
    const r3 = await pollFolderAsync(env, r2.org, dir, (async () => null) as never, undefined, { ...out, at: () => '2026-12-16T10:05:00' });
    expect(readAnswerBytes(fs.readFileSync(r3.answered[0]))?.analyses).toEqual([]);
    expect((await pollFolderAsync(env, r3.org, dir, (async () => null) as never, undefined, out)).answered).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
