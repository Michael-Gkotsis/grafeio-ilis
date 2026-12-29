// The joined state of a higher office («Όλη η Μονάδα», step 2a): its ΗΚΑΙ, month totals and calendar cells are exactly
// those of the offices, over seeded offices with their own columns, lists, ΗΚΑΙ time, cadre and duties.
import { describe, expect, it } from 'vitest';
import { calModel } from '../src/core/cadre/monthCal';
import { hkaiCounts, type Hkai } from '../src/core/duty/hkaiCount';
import { dutyStats, monthStats } from '../src/core/duty/dutyStats';
import { allPosts } from '../src/core/duty/posts';
import { svcAwayIn } from '../src/core/duty/svcCol';
import type { BlockDef } from '../src/core/model/duty';
import type { Settings } from '../src/core/model/settings';
import { emptyState, type AppState } from '../src/core/model/state';
import type { TypeKey } from '../src/core/model/status';
import { mergeStates, ownCounts, remapPid } from '../src/core/org';
import { cadreAbsKinds } from '../src/core/people/cadreAbsOwn';
import { hkColsOf, hkRowList } from '../src/core/people/hkRows';
import { itemKey } from '../src/core/people/ranks';
import { ownChanged } from '../src/renderer/app/useOwnStamp';
import { fakePeople } from './fixtures';

const DAYS = Array.from({ length: 12 }, (_, i) => '2026-12-' + String(10 + i));
const SELF = 'unit';

/** A small seeded generator (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => Math.floor(next() * n);
  return { int, pick: <T>(l: readonly T[]): T => l[int(l.length)], some: (p: number) => next() < p };
}
type Rng = ReturnType<typeof rng>;

const block = (id: string, hkCol?: string): BlockDef => ({
  id,
  kind: 'th',
  name: 'ΔΟΚΙΜΗ ' + id,
  armed: false,
  custom: true,
  ...(hkCol && { hkCol }),
  posts: [1, 2].map((i) => ({ k: id + 's' + i, label: id + i, short: id + i })),
});

/** Lists by office: the same key «u1» and «u2» mean different things; one has other defaults for a status and ΣΤΕΠ. */
function listsOf(n: number): Settings['lists'] {
  const variants: NonNullable<Settings['lists']>[] = [
    {
      hkCols: [{ key: 'u1', name: 'Φυλάκιο Χ', grp: 'abs' }],
      leaveKinds: { add: [{ name: 'Δοκιμαστική', col: 'u1' }] },
      cadreAbs: { add: [{ name: 'Σχολείο Χ', col: 'ekp' }] },
    },
    {
      hkCols: [
        { key: 'u1', name: 'Πλυντήρια', grp: 'kol' },
        { key: 'u2', name: 'Φυλάκιο Χ', grp: 'abs' },
      ],
      typeCols: { EY: 'u1' },
      stepCol: 'u1',
      hkRows: [{ name: 'Δόκιμοι', grp: 'nco', ranks: ['ΣΤΡ'] }],
      leaveKinds: { add: [{ name: 'Τοπική', col: 'u2' }] },
    },
    {
      hkCols: [{ key: 'u1', name: 'Αποθήκες', grp: 'abs' }],
      cadreRow: { [itemKey('Λοχίας')]: 'Επιλοχίες' },
    },
  ];
  return variants[n % variants.length];
}

const COLS_OF_BLOCKS = ['mag', 'allh', 'u1', undefined];

function settingsOf(n: number): Settings {
  const s = emptyState().settings;
  return {
    ...s,
    mode: 'unit',
    lists: listsOf(n),
    blocks: [...s.blocks, ...COLS_OF_BLOCKS.map((col, i) => block('b' + i, col))],
    cadreDuty: {
      groups: [
        {
          id: 'g1',
          name: 'ΟΜΑΔΑ',
          services: [
            { id: 'v1', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: false, hkCol: n % 2 === 0 ? 'u1' : '' },
            { id: 'v2', name: 'ΕΞΩ', short: 'ΕΞ', perDay: 1, h24: false, hkCol: 'allh' },
          ],
        },
      ],
      limits: { off: { base: 5, extra: 2 }, nco: { base: 5, extra: 2 } },
      rest: 1,
      carry: true,
      fairHol: true,
    },
  };
}

const TYPE_KEYS: TypeKey[] = ['LEAVE', 'LEAVE', 'EY', 'PUN', 'NOS', 'STEP', 'KOL', 'AGN', 'APS', 'EA'];

interface Opts {
  /** No cadre list: the typed numbers of Settings. */
  typedCadre?: boolean;
  soldiers?: number;
}

/** One office with soldiers, cadre, statuses, seats, a duty log with other offices' entries and hand-written cells. */
function officeState(seed: number, opts: Opts = {}): AppState {
  const r: Rng = rng(seed);
  const s = emptyState();
  s.settings = settingsOf(seed);
  s.rules = { ...s.rules, hkTime: seed % 2 ? '08:00' : '12:00' };
  s.people = fakePeople(opts.soldiers ?? 25).map((p) => ({
    ...p,
    rank: r.pick(['ΣΤΡ', 'ΣΤΡ', 'ΣΤΡ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ']),
    origin: r.some(0.1) ? 'ΕΠΟΠ' : undefined,
    attached: r.some(0.1),
    active: !r.some(0.05),
  }));
  if (opts.typedCadre) s.settings = { ...s.settings, cadre: { Λοχίες: 2, Ίλαρχοι: 1 } };
  else
    s.cadreList = Array.from({ length: 8 }, (_, i) => ({
      id: 'k' + i,
      rank: r.pick(['Λοχίας', 'Ίλαρχος', 'Επιλοχίας', 'Δεκανέας']),
      hk: '',
      last: 'ΣΤΕΛΕΧΟΣ' + i,
      first: 'Α',
      spec: '',
      active: true,
      ...(i < 3 && { pid: -(i + 1), origin: 'ΕΠΟΠ', monthMax: 3 }),
    }));
  const kinds = (s.settings.lists?.leaveKinds?.add ?? []).map((x) => x.name);
  s.statuses = Array.from({ length: 30 }, (_, i) => {
    const type = r.pick(TYPE_KEYS);
    const from = r.pick(DAYS);
    return {
      id: 's' + i,
      pid: r.int(s.people.length) + 1,
      type,
      from,
      to: from < '2026-12-18' ? '2026-12-2' + r.int(2) : from,
      ...(type === 'LEAVE' && { kind: r.pick(['Κανονική', 'Αναρρωτική', ...kinds]) }),
      ...(type === 'KOL' && { minus: true, hkCol: r.pick(['u1', 'kin', 'u2']) }),
      ...(r.some(0.2) && { fromTime: '10:00' }),
    };
  });
  s.cadreAbs = s.cadreList.length
    ? Array.from({ length: 5 }, (_, i) => {
        const from = r.pick(DAYS);
        const kind = r.pick(cadreAbsKinds(s.settings.lists))[0];
        return { id: 'a' + i, cid: 'k' + r.int(8), kind, from, to: from };
      })
    : [];
  s.cadreDuties = s.cadreList.length
    ? DAYS.filter(() => r.some(0.6)).map((date, i) => ({
        id: 'd' + i,
        date,
        svc: r.pick(['v1', 'v2']),
        cid: 'k' + r.int(8),
      }))
    : [];
  const keys = allPosts(s.settings).map((p) => p.k);
  const seatPids = [...s.people.map((p) => p.id), ...s.cadreList.flatMap((c) => (c.pid ? [c.pid] : []))];
  for (const d of DAYS) {
    s.guards[d] = Object.fromEntries(keys.filter(() => r.some(0.35)).map((k) => [k, r.pick(seatPids)]));
    if (r.some(0.5)) s.dutyLog[d] = [{ pid: r.int(s.people.length) + 1, kind: r.pick(['th', 'op', 'ly'] as const) }];
    if (r.some(0.3))
      (s.dutyLog[d] ||= []).push({ pid: r.int(s.people.length) + 1, kind: 'th', t: 'b:b0', x: 'other', l: 'Θ · Άλλο' });
    if (r.some(0.2)) s.dutyOnce = { ...s.dutyOnce, [d]: [String(r.int(5) + 1)] };
    if (r.some(0.3)) {
      const row = r.pick(['Στρατιώτες', 'Λοχίες']);
      s.hkaiManual[d] = { cells: { [row]: { kin: 1, u1: 2, ab: 1 } }, text: {} };
    }
  }
  s.dutyHand = { '2026-12': { 2: { on: '2026-12-09', n: { th: 2 } } } };
  return s;
}

const office = (i: number) => ({ id: 'c' + i, level: 'company' as const, name: i + 'ος Λόχος' });

/** The unit and three offices below; company soldiers sit on seats of the unit, and their company knows it (`x`). */
function world(seed: number, own = true) {
  const unit = officeState(seed * 10, { soldiers: 6 });
  const below = [1, 2, 3].map((i) => officeState(seed * 10 + i, { typedCadre: i === 3 }));
  const r = rng(seed + 500);
  if (own)
    for (const d of DAYS) {
      if (!r.some(0.6)) continue;
      const slot = r.int(3);
      const pid = r.int(20) + 1;
      const k = allPosts(unit.settings).find((p) => !unit.guards[d][p.k])!.k;
      const post = allPosts(unit.settings).find((p) => p.k === k)!;
      unit.guards[d][k] = remapPid(slot, pid);
      (below[slot].dutyLog[d] ||= []).push({
        pid,
        kind: post.kind,
        x: SELF,
        l: 'Θέση · Μονάδα',
        ...(k === 'dy' && { dy: true }),
      });
    }
  const offices = below.map((state, i) => ({ office: office(i + 1), state, slot: i }));
  const all = [
    ...(own ? [{ office: { id: SELF, level: 'unit' as const, name: 'Μονάδα' }, state: unit, own: true as const }] : []),
    ...offices,
  ];
  const joined = mergeStates(all, unit.settings, { self: SELF, rules: unit.rules });
  return { all, joined };
}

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
