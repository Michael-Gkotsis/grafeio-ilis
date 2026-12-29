// Seeded offices and their joined state, for the tests of «Όλη η Μονάδα» (levels-joined-*.test.ts): own lists and ΗΚΑΙ
// columns by office, cadre (the third company keeps only numbers), seats, a duty log and hand-written cells.
import { allPosts } from '../../src/core/duty/posts';
import type { BlockDef } from '../../src/core/model/duty';
import type { Settings } from '../../src/core/model/settings';
import { emptyState, type AppState } from '../../src/core/model/state';
import type { TypeKey } from '../../src/core/model/status';
import { mergeStates, remapPid } from '../../src/core/org';
import { cadreAbsKinds } from '../../src/core/people/cadreAbsOwn';
import { itemKey } from '../../src/core/people/ranks';
import { fakePeople } from '../fixtures';

export const DAYS = Array.from({ length: 12 }, (_, i) => '2026-12-' + String(10 + i));
export const SELF = 'unit';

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
export function officeState(seed: number, opts: Opts = {}): AppState {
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

export const office = (i: number) => ({ id: 'c' + i, level: 'company' as const, name: i + 'ος Λόχος' });

/** The unit and three offices below; company soldiers sit on seats of the unit, and their company knows it (`x`). */
export function world(seed: number, own = true) {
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
