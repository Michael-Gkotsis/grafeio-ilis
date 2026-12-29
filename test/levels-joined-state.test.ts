// The joined state of a higher office («Όλη η Μονάδα», step 2a): its ΗΚΑΙ, month totals and calendar cells are exactly
// those of the offices, over seeded offices with their own columns, lists, ΗΚΑΙ time, cadre and duties.
import { describe, expect, it } from 'vitest';
import { calModel } from '../src/core/cadre/monthCal';
import { hkaiCounts, type Hkai } from '../src/core/duty/hkaiCount';
import { dutyStats, monthStats } from '../src/core/duty/dutyStats';
import { svcAwayIn } from '../src/core/duty/svcCol';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates, ownCounts, remapPid } from '../src/core/org';
import { hkColsOf, hkRowList } from '../src/core/people/hkRows';
import { itemKey } from '../src/core/people/ranks';
import { ownChanged } from '../src/renderer/app/useOwnStamp';
import { fakePeople } from './fixtures';
import { DAYS, office, officeState, world } from './support/joined-world';

const NUMBERS = ['total', 'apo', 'kol', 'avail', 'guardsN', 'soldiers', 'cadreN'] as const;

/** A column by what it means: a base key, or group and heading of an own one (without « (office)»). */
const colName = (s: AppState, k: string): string => {
  const own = hkColsOf(s.settings.lists).find((x) => x.key === k);
  return own ? own.grp + ':' + itemKey(own.name.replace(/ \([^)]*\)$/, '')) : k;
};

type Tally = Record<string, number>;
const add = (t: Tally, k: string, n: number) => {
  if (n) t[k] = (t[k] ?? 0) + n;
};

/** The ΗΚΑΙ of one state as flat numbers: rows × columns, and the people of each column by joined number. */
function flat(
  s: AppState,
  h: Hkai,
  pid: (n: number) => number,
  cid: string,
  t: Tally,
  people: Record<string, string[]>,
) {
  for (const k of NUMBERS) add(t, k, h[k]);
  const rows = hkRowList(s.settings.lists);
  for (const [row, v] of Object.entries(h.rank)) {
    expect(rows).toContain(row);
    add(t, row + '|n', v.n);
    add(t, row + '|attached', v.attached);
    for (const [k, n] of Object.entries(v.c)) add(t, row + '|' + colName(s, k), n);
  }
  for (const [k, l] of Object.entries(h.cols))
    if (l.length) (people[colName(s, k)] ||= []).push(...l.map((p) => String(pid(p.id))));
  for (const [k, l] of Object.entries(h.cadre)) (people[colName(s, k)] ||= []).push(...l.map((c) => cid + c.id));
}

const sorted = (people: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(people).map(([k, l]) => [k, [...l].sort()]));

describe('the ΗΚΑΙ of the joined state is the sum of the offices', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i, every day', (seed) => {
    const { all, joined } = world(seed, seed % 4 !== 0);
    let seen = 0;
    for (const d of DAYS) {
      const want: Tally = {};
      const wantPeople: Record<string, string[]> = {};
      for (const o of all) {
        const own = 'own' in o;
        const pid = (n: number) => (own ? n : remapPid((o as { slot: number }).slot, n));
        flat(o.state, hkaiCounts(o.state, d), pid, own ? '' : o.office.id + ':', want, wantPeople);
      }
      const got: Tally = {};
      const gotPeople: Record<string, string[]> = {};
      flat(joined, hkaiCounts(joined, d), (n) => n, '', got, gotPeople);
      expect(got).toEqual(want);
      expect(sorted(gotPeople)).toEqual(sorted(wantPeople));
      seen += got.guardsN ?? 0;
    }
    expect(seen).toBeGreaterThan(0);
    expect(svcAwayIn(joined)).toBe(true);
  });
});

describe('the duties of the joined state', () => {
  it.each([1, 2, 3, 5])('seed %i: each soldier has the month total and the cells of his own office', (seed) => {
    const { all, joined } = world(seed);
    const total = monthStats(dutyStats(joined), '2026-12');
    const grid = new Map(calModel(joined, '2026-12', 'all').rows.map((x) => [x.p.id, x]));
    let duties = 0;
    for (const o of all) {
      const pid = (n: number) => ('own' in o ? n : remapPid((o as { slot: number }).slot, n));
      const mine = monthStats(dutyStats(o.state), '2026-12');
      for (const row of calModel(o.state, '2026-12', 'all').rows) {
        const there = grid.get(pid(row.p.id))!;
        const inOffice = 'own' in o ? o.state.people.some((p) => p.id === row.p.id) : true;
        if (!inOffice) continue;
        expect(total.get(pid(row.p.id))?.total ?? 0).toBe(mine.get(row.p.id)?.total ?? 0);
        const text = (c: { text: string; kind: string }) => c.text;
        expect(there.cells.map(text)).toEqual(row.cells.map(text));
        duties += row.cells.filter((c) => c.kind === 'duty').length;
      }
    }
    expect(duties).toBeGreaterThan(50);
  });
  it('keeps no seat: every duty is a log entry, and own ids are unchanged', () => {
    const { all, joined } = world(1);
    expect(joined.guards).toEqual({});
    expect(joined.people.slice(0, 6).map((p) => p.id)).toEqual(all[0].state.people.map((p) => p.id));
    expect(joined.people[0].sub).toBe('Μονάδα');
    expect(new Set(joined.people.map((p) => p.id)).size).toBe(joined.people.length);
    expect(new Set(joined.cadreList.map((c) => c.id)).size).toBe(joined.cadreList.length);
  });
});

describe('two offices give one item name different columns', () => {
  it('the joined lists show the first one; each office is still counted in its own column', () => {
    const make = (col: string) => {
      const s = officeState(2, { soldiers: 1 });
      s.settings = { ...s.settings, lists: { leaveKinds: { add: [{ name: 'Ίδια', col }] } } };
      s.people[0] = { ...s.people[0], active: true };
      s.statuses = [{ id: 's', pid: 1, type: 'LEAVE', kind: 'Ίδια', from: DAYS[0], to: DAYS[0] }];
      s.guards = {};
      s.hkaiManual = {};
      return s;
    };
    const joined = mergeStates(
      [
        { office: office(1), state: make('ka') },
        { office: office(2), state: make('eid') },
      ],
      emptyState().settings,
    );
    expect(joined.settings.lists?.leaveKinds?.add).toEqual([{ name: 'Ίδια', col: 'ka' }]);
    const h = hkaiCounts(joined, DAYS[0]);
    expect([h.cols.ka.length, h.cols.eid.length]).toEqual([1, 1]);
  });
});

describe('the own office and the number of offices', () => {
  it('counts only with people or typed numbers', () => {
    const s = emptyState();
    expect(ownCounts(s)).toBe(false);
    expect(ownCounts({ ...s, people: [{ ...fakePeople(1)[0], active: false }] })).toBe(false);
    expect(ownCounts({ ...s, people: fakePeople(1) })).toBe(true);
    expect(ownCounts({ ...s, settings: { ...s.settings, cadre: { Λοχίες: 1 } } })).toBe(true);
  });
  it('joins 30 offices', () => {
    const offices = Array.from({ length: 30 }, (_, i) => ({
      office: office(i + 1),
      state: officeState(1, { soldiers: 3 }),
      slot: i,
    }));
    const joined = mergeStates(offices, emptyState().settings);
    expect(joined.people).toHaveLength(90);
    expect(new Set(joined.people.map((p) => p.id)).size).toBe(90);
    expect(joined.joined!.parts).toHaveLength(30);
  });
  it('is read again only when a counted part of the own office changed', () => {
    const empty = emptyState();
    const full = { ...empty, people: fakePeople(1) };
    expect(ownChanged(full, full)).toBe(false);
    expect(ownChanged(full, { ...full, audit: [] } as never)).toBe(false);
    expect(ownChanged(full, { ...full, statuses: [] })).toBe(true);
    expect(ownChanged(empty, { ...empty, statuses: [] })).toBe(false);
    expect(ownChanged(empty, full)).toBe(true);
  });
});
