// Tests of src/core/org (office levels, PR 1.1): org file reading, merged state, office rows.
import { describe, expect, it } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { emptyState, type AppState } from '../src/core/model/state';
import {
  addChild,
  freshness,
  mergeStates,
  officeRow,
  readInvite,
  readOrg,
  readPackMeta,
  sumRows,
  type Office,
} from '../src/core/org';
import { fakePeople } from './fixtures';

const ids = () => 'new-id';
const off = (id: string, name = id): Office => ({ id, level: 'company', name });

describe('readOrg', () => {
  it('missing, junk or non-object input = a company with a new id', () => {
    const want = { self: { id: 'new-id', level: 'company', name: '' }, children: [], remindDays: 1 };
    for (const bad of [undefined, null, 5, 'x', [], {}]) expect(readOrg(bad, ids)).toEqual(want);
  });
  it('keeps valid fields, drops junk and duplicate children', () => {
    const o = readOrg(
      {
        self: { id: 'A', level: 'unit', name: 'Ίλη' },
        parent: { id: 'P', level: 'brigade', name: 'Ταξ' },
        children: [
          { id: 'B', level: 'company', name: 'Β', last: { at: '2026-12-01T10:00', file: 'f.db' }, junk: 1 },
          { id: 'B', level: 'company', name: 'dup' },
          { id: 'A', level: 'company', name: 'self' },
          { id: 'C', level: 'nope', name: 'x' },
          7,
        ],
        remindDays: 99,
        folder: 'X:\\share',
        extra: true,
      },
      ids,
    );
    expect(o).toEqual({
      self: { id: 'A', level: 'unit', name: 'Ίλη' },
      parent: { id: 'P', level: 'brigade', name: 'Ταξ' },
      children: [{ id: 'B', level: 'company', name: 'Β', last: { at: '2026-12-01T10:00', file: 'f.db' } }],
      remindDays: 1,
      folder: 'X:\\share',
    });
    expect(readOrg({ remindDays: 30 }, ids).remindDays).toBe(30);
    expect(readOrg({ remindDays: 2.5 }, ids).remindDays).toBe(1);
  });
  it('invite and package meta: valid value or null', () => {
    expect(readInvite({ v: 1, from: off('a'), to: off('b') })).toEqual({ v: 1, from: off('a'), to: off('b') });
    expect(readInvite({ v: 2, from: off('a'), to: off('b') })).toBeNull();
    expect(readInvite({ v: 1, from: off('a') })).toBeNull();
    const m = { v: 1, from: off('a'), to: off('b'), at: '2026-12-08T09:00', schema: 3, appVersion: '1.0.1' };
    expect(readPackMeta(m)).toEqual(m);
    expect(readPackMeta({ ...m, schema: 'x' })).toBeNull();
    expect(readPackMeta(null)).toBeNull();
  });
});

describe('addChild and freshness', () => {
  const org = readOrg({ self: off('A') }, ids);
  it('adds once, refuses a duplicate and the own id', () => {
    const r = addChild(org, off('B'));
    expect(r.ok && r.org.children.map((c) => c.id)).toEqual(['B']);
    expect(org.children).toEqual([]);
    if (!r.ok) throw new Error('x');
    expect(addChild(r.org, off('B')).ok).toBe(false);
    expect(addChild(r.org, off('A')).ok).toBe(false);
  });
  it('freshness counts whole days; never sent = -1', () => {
    expect(freshness(undefined, '2026-12-08', 1)).toEqual({ ok: false, late: -1 });
    expect(freshness('2026-12-08T08:00', '2026-12-08', 1)).toEqual({ ok: true });
    expect(freshness('2026-12-07T23:00', '2026-12-08', 1)).toEqual({ ok: true });
    expect(freshness('2026-12-05T10:00', '2026-12-08', 1)).toEqual({ ok: false, late: 3 });
  });
});

describe('mergeStates', () => {
  const mk = (n: number): AppState => {
    const s = emptyState();
    s.people = fakePeople(n);
    s.statuses = [{ id: 's1', pid: 2, type: 'EY', from: '2026-12-01', to: '2026-12-10', req: 'r1' }];
    s.requests = [{ id: 'r1', pid: 2, date: '2026-12-01', text: 't', sid: 's1' }];
    s.cadreList = [{ id: 'c1', rank: 'ΛΧΙΑΣ', hk: 'x', last: 'Κ', first: '', active: true, pid: -3 }];
    s.cadreAbs = [{ id: 'a1', cid: 'c1', kind: 'X', from: '2026-12-01', to: '2026-12-02' }];
    s.gone = [{ ...fakePeople(1)[0], id: 9, deleted: '2026-11-01' }];
    return s;
  };
  const a = mk(3);
  const b = mk(2);
  const before = JSON.stringify([a, b]);
  const own = { ...DEFAULT_SETTINGS, mode: 'centre' as const };
  const m = mergeStates(
    [
      { office: off('A', 'ΑΛΦΑ'), state: a },
      { office: off('B', 'ΒΗΤΑ'), state: b },
    ],
    own,
  );

  it('keeps every person once with no id clash; sub = office name', () => {
    expect(m.people.map((p) => p.id)).toEqual([1000001, 1000002, 1000003, 2000001, 2000002]);
    expect(new Set(m.people.map((p) => p.id)).size).toBe(5);
    expect(m.people.map((p) => p.sub)).toEqual(['ΑΛΦΑ', 'ΑΛΦΑ', 'ΑΛΦΑ', 'ΒΗΤΑ', 'ΒΗΤΑ']);
    expect(m.gone?.map((p) => p.id)).toEqual([1000009, 2000009]);
  });
  it('statuses and requests follow their soldier; ids are prefixed', () => {
    expect(m.statuses.map((s) => [s.id, s.pid, s.req])).toEqual([
      ['A:s1', 1000002, 'A:r1'],
      ['B:s1', 2000002, 'B:r1'],
    ]);
    expect(m.requests.map((r) => [r.id, r.pid, r.sid])).toEqual([
      ['A:r1', 1000002, 'A:s1'],
      ['B:r1', 2000002, 'B:s1'],
    ]);
  });
  it('cadre ids are prefixed, negative seat numbers keep the sign', () => {
    expect(m.cadreList.map((c) => [c.id, c.pid])).toEqual([
      ['A:c1', -1000003],
      ['B:c1', -2000003],
    ]);
    expect(m.cadreAbs.map((x) => [x.id, x.cid])).toEqual([
      ['A:a1', 'A:c1'],
      ['B:a1', 'B:c1'],
    ]);
  });
  it('settings = own with unit mode; the rest is empty; inputs are not mutated', () => {
    expect(m.settings.mode).toBe('unit');
    expect(own.mode).toBe('centre');
    expect(m.guards).toEqual({});
    expect(m.notes).toEqual([]);
    expect(JSON.stringify([a, b])).toBe(before);
  });
});

describe('office rows', () => {
  const s = emptyState();
  s.people = fakePeople(6);
  s.statuses = [{ id: 's1', pid: 2, type: 'NOS', from: '2026-12-01', to: '2026-12-31' }];
  const day = '2026-12-08';
  it('officeRow equals the numbers of hkaiCounts', () => {
    const h = hkaiCounts(s, day);
    const r = officeRow(s, day);
    expect(r).toEqual({ total: h.total, apo: h.apo, kol: h.kol, avail: h.avail, guardsN: h.guardsN });
    expect(r.total).toBeGreaterThan(0);
  });
  it('sumRows adds every column; no rows = zeros', () => {
    const r = officeRow(s, day);
    const t = sumRows([r, r]);
    expect(t.total).toBe(r.total * 2);
    expect(t.avail).toBe(r.avail * 2);
    expect(sumRows([])).toEqual({ total: 0, apo: 0, kol: 0, avail: 0, guardsN: 0 });
  });
});
