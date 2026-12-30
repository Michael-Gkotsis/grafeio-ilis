// biome-ignore-all format: dense test lines, like the other screen tests
// L4.3: the unit's «Υπηρεσίες» screens see the soldiers of the offices below: the pool context, the overlay store, the chip in the seat
// line and in the picker, the line of the late offices, the spread line, and the places outside Υπηρεσίες that read seats with unknown pids.
import { poolTab } from '../src/renderer/pages/guard/model/guardTab';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lateOffices, officeOfPid, poolDay, poolOf, poolsLine, poolsSame, spreadCounts, spreadLine, type OrgFile, type PoolOffice } from '../src/core/org';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { postsOn } from '../src/core/duty/posts';
import { emptyOn } from '../src/renderer/pages/guard/model/guardView';
import { guardGapToday } from '../src/renderer/pages/today/model/dayJobs';
import { frouraEmpty, frouraSheet } from '../src/renderer/sheets';
import { hkaiBack } from '../src/renderer/shared/lib/sheets/hkai';
import { dutyPicks } from '../src/core/weapons/weaponPick';
import { GuardScreen } from '../src/renderer/screens/guard';
import { SeatPickDialog } from '../src/renderer/pages/guard/ui/SeatPickDialog';
import { useGuard } from '../src/renderer/pages/guard/model/useGuard';
import { NO_POOLS, OrgCtx, OwnStore, PoolCtx, PoolStore, StoreCtx, storeWithPools, usePool, useStore } from '../src/renderer/shared/model';
import { PoolProvider } from '../src/renderer/app/PoolProvider';
import * as H from './support/screens-harness';
import { textOfHtml } from './support/html';
import { loadWorld } from './support/behaviour';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const A = { id: 'A', level: 'company', name: '1ος Λόχος' } as const;
const B = { id: 'B', level: 'company', name: '2ος Λόχος' } as const;
const FROM = '2026-10-01';
const TO = '2026-12-31';
let world: H.World;
beforeAll(async () => { world = (await loadWorld()).world; });

/** A pool of office `o` (index `i`) with `n` soldiers, data of the day `at`. */
function pool(o: typeof A | typeof B, i: number, n: number, at: string): PoolOffice {
  const s = { ...world.state, people: world.state.people.slice(0, n).map((p) => ({ ...p, cid: undefined })), guards: {}, dutyLog: {}, statuses: [] };
  return poolOf(o, i, s, FROM, TO, 'U', at);
}
const pools = (): PoolOffice[] => [pool(A, 0, 3, '2026-11-08'), pool(B, 1, 3, '2026-11-02')];
const org = (): OrgFile => ({ self: { id: 'U', level: 'unit', name: 'Μονάδα' }, children: [{ ...A, last: { at: '2026-11-08T08:00:00', file: 'a' } }, { ...B, last: { at: '2026-11-02T08:00:00', file: 'b' } }], remindDays: 1 }) as OrgFile;

describe('pure words and counts', () => {
  let ps: PoolOffice[] = [];
  beforeAll(() => { ps = pools(); });
  it('officeOfPid finds the office of a pooled man, and nobody for an own man or a cadre seat', () => {
    expect(officeOfPid(ps, ps[1].people[0].id)?.name).toBe('2ος Λόχος');
    expect(officeOfPid(ps, ps[0].people[0].id)?.name).toBe('1ος Λόχος');
    expect(officeOfPid(ps, 5)).toBeNull();
    expect(officeOfPid(ps, -3_000_001)).toBeNull();
    expect(officeOfPid(ps, 9_000_001)).toBeNull();
  });
  it('the day of a pool is dd/mm; the late rule uses remindDays', () => {
    expect(poolDay(ps[0])).toBe('08/11');
    expect(poolDay({})).toBe('');
    expect(lateOffices(ps, '2026-11-09', 1).map((p) => p.name)).toEqual(['2ος Λόχος']);
    expect(lateOffices(ps, '2026-11-09', 10)).toEqual([]);
    expect(lateOffices([{ ...ps[0], at: undefined }], '2026-11-09', 1)).toHaveLength(1);
    expect(poolsLine(ps, '2026-11-09', 1).map((x) => [x.text, x.late])).toEqual([['1ος Λόχος 08/11', false], ['2ος Λόχος 02/11', true]]);
  });
  it('the spread counts the filled seats by office; one office alone gives no line', () => {
    const g = { a: 5, b: ps[0].people[0].id, c: ps[1].people[0].id, d: ps[1].people[1].id, e: null, f: -4 };
    expect(spreadCounts(g, ps, 'Μονάδα')).toEqual([{ name: 'Μονάδα', n: 1 }, { name: '1ος Λόχος', n: 1 }, { name: '2ος Λόχος', n: 2 }]);
    expect(spreadLine(spreadCounts(g, ps, 'Μονάδα'))).toBe('Από: Μονάδα 1 · 1ος Λόχος 1 · 2ος Λόχος 2');
    expect(spreadLine(spreadCounts({ a: 5, b: 6 }, ps, 'Μονάδα'))).toBe('');
    expect(spreadLine(spreadCounts({ a: ps[0].people[0].id }, ps, 'Μονάδα'))).toBe('Από: 1ος Λόχος 1');
  });
  it('poolsSame is true for equal pools', () => {
    expect(poolsSame(pools(), pools())).toBe(true);
    expect(poolsSame(pools(), [pools()[0]])).toBe(false);
  });
});

describe('PoolStore', () => {
  it('with no pool it gives the SAME store object; with pools the state has their men', () => {
    expect(storeWithPools(world.store, NO_POOLS)).toBe(world.store);
    const ps = pools();
    const s = storeWithPools(world.store, ps);
    expect(s).not.toBe(world.store);
    expect(s.state.people.length).toBe(world.store.state.people.length + 6);
    expect(s.run).toBe(world.store.run);
    expect(storeWithPools(world.store, ps).state).toBe(s.state); // cached by state + pools
  });
  it('with no provider usePool says no pools', () => {
    let seen: unknown = null;
    const Probe = () => { seen = usePool().pools; return null; };
    renderToStaticMarkup(h(Probe));
    expect(seen).toBe(NO_POOLS);
  });
});

/** The world with a company man in the first seat of tomorrow. */
function seated() {
  const ps = pools();
  const k = postsOn(world.state.settings, H.TOMORROW)[0].k;
  const pid = ps[0].people[0].id;
  const state = { ...world.state, guards: { ...world.state.guards, [H.TOMORROW]: { [k]: pid } } };
  return { ps, k, pid, w: { ...world, state, store: { ...world.store, state } } as H.World, name: ps[0].people[0].last };
}
const withPools = (ps: readonly PoolOffice[], el: ReactElement) =>
  h(OrgCtx.Provider, { value: { org: org(), setOrg() {}, sentAt: undefined, reload: async () => {} } }, h(PoolCtx.Provider, { value: { pools: ps, at: '2026-11-09', reload: async () => {} } }, el));

describe('Υπηρεσίες with company men', () => {
  it('the seat line shows the name and the office chip, and the day strip the spread line', () => {
    const { ps, w, name } = seated();
    const t = textOfHtml(H.renderIn(w, 'guard', { guardDate: H.TOMORROW }, withPools(ps, h(GuardScreen as never))));
    expect(t).toContain(name);
    expect(t).toContain('1ος Λόχος');
    expect(t).toContain('Από: 1ος Λόχος 1'); // the unit has no seat that day: it is left out
  });
  it('without pools the screen is the same markup as before (no chip, no spread line)', () => {
    const { w } = seated();
    // the same office tree with no pool provider: an office with offices below has the office buttons either way (step 5a)
    const tree = h(OrgCtx.Provider, { value: { org: org(), setOrg() {}, sentAt: undefined, reload: async () => {} } }, h(GuardScreen as never));
    const a = H.renderIn(w, 'guard', { guardDate: H.TOMORROW }, tree);
    expect(a).not.toContain('pool__');
    const b = H.renderIn(w, 'guard', { guardDate: H.TOMORROW }, withPools([], h(GuardScreen as never)));
    expect(b).toBe(a);
  });
  it('the picker lists company men with the chip, the line of sources and the late office in orange with words', () => {
    const { ps, w, k } = seated();
    const Pick = () => { const G = useGuard(); return h(SeatPickDialog, { G, k }); };
    const html = H.renderIn(w, 'guard', { guardDate: H.TOMORROW }, withPools(ps, h(PoolStore, null, h(Pick))));
    const t = textOfHtml(html);
    expect(t).toContain('Στοιχεία λόχων: 1ος Λόχος 08/11 · ⚠ 2ος Λόχος 02/11 (παλιά στοιχεία)');
    expect(html).toContain('pool__src is-late');
    expect(html).toContain('pool__chip');
    expect(t).toContain(ps[1].people[0].last);
  });
});

describe('the set-up parts of Υπηρεσίες keep the unit\'s own men', () => {
  it('OwnStore inside PoolStore gives the plain store back; outside one it changes nothing', () => {
    const { ps, w } = seated();
    let inner: unknown = null;
    let own: unknown = null;
    const Probe = () => { inner = useStore().state; return null; };
    const OwnProbe = () => { own = useStore().state; return null; };
    renderToStaticMarkup(h(StoreCtx.Provider, { value: w.store }, withPools(ps, h(PoolStore, null, h(Probe), h(OwnStore, null, h(OwnProbe))))));
    expect((inner as typeof w.state).people.length).toBe(w.state.people.length + 6);
    expect(own).toBe(w.state);
    renderToStaticMarkup(h(StoreCtx.Provider, { value: w.store }, h(OwnStore, null, h(OwnProbe))));
    expect(own).toBe(w.state);
  });
  it('PoolStore with on=false gives the plain store; only «Θέσεις» and «Έλεγχος» read the pools', () => {
    const { ps, w } = seated();
    let inner: unknown = null;
    const Probe = () => { inner = useStore(); return null; };
    renderToStaticMarkup(h(StoreCtx.Provider, { value: w.store }, withPools(ps, h(PoolStore, { on: false } as Parameters<typeof PoolStore>[0], h(Probe)))));
    expect(inner).toBe(w.store);
    expect(['posts', 'check', 'who', 'skips', 'sistat', 'setup', 'excel'].filter(poolTab)).toEqual(['posts', 'check']);
  });
});

describe('outside Υπηρεσίες a company pid in a seat (plain state)', () => {
  it('is not an empty seat', () => {
    const { w } = seated();
    expect(emptyOn(w.state, H.TOMORROW)).toBe(postsOn(w.state.settings, H.TOMORROW).length - 1);
    const k = postsOn(world.state.settings, H.TODAY)[0].k;
    const s = { ...world.state, guards: { ...world.state.guards, [H.TODAY]: { [k]: 1_000_001 } } };
    expect(guardGapToday(s, H.TODAY, 0)?.n ?? 0).toBeLessThanOrEqual(guardGapToday({ ...s, guards: { [H.TODAY]: {} } }, H.TODAY, 0)!.n - 1);
  });
  it('is not a rule break and does not crash the check', () => {
    const k = postsOn(world.state.settings, H.TODAY)[0].k;
    const s = { ...world.state, guards: { ...world.state.guards, [H.TODAY]: { [k]: 1_000_001 } } };
    expect(() => ruleBreaks(s, [H.TODAY])).not.toThrow();
    expect(ruleBreaks(s, [H.TODAY]).filter((b) => b.pid === 1_000_001)).toEqual([]);
  });
});

describe('the papers and lists drawn on the plain state with a company pid in a seat', () => {
  const plain = () => {
    const k = postsOn(world.state.settings, H.TODAY)[0].k;
    return { k, s: { ...world.state, guards: { ...world.state.guards, [H.TODAY]: { [k]: 1_000_001 } } } };
  };
  it('the ΦΡΟΥΡΑ picture, the ΗΚΑΙ back picture and the weapon duty list do not crash', () => {
    const { s } = plain();
    expect(() => frouraSheet(s, H.TODAY)).not.toThrow();
    expect(() => hkaiBack(s, H.TODAY)).not.toThrow();
    expect(() => dutyPicks(s, H.TODAY)).not.toThrow();
  });
  it('a company seat is not counted as empty by the «Σήμερα» count of the ΦΡΟΥΡΑ', () => {
    const { s } = plain();
    expect(frouraEmpty(s, H.TODAY)).toBe(frouraEmpty({ ...s, guards: { ...s.guards, [H.TODAY]: {} } }, H.TODAY) - 1);
  });
});

describe('PoolProvider', () => {
  it('a company (no children) never calls orgPool; the context says no pools', () => {
    const spy = vi.fn(async () => ({ ok: true as const, pools: [], at: '' }));
    (globalThis as any).window = { ...(globalThis as any).window, api: { orgPool: spy } };
    let seen: unknown = null;
    const Probe = () => { seen = usePool().pools; return null; };
    const company: OrgFile = { self: { id: 'C', level: 'company', name: 'Λόχος' }, children: [], remindDays: 1 } as OrgFile;
    renderToStaticMarkup(h(StoreCtx.Provider, { value: world.store }, h(OrgCtx.Provider, { value: { org: company, setOrg() {}, sentAt: undefined, reload: async () => {} } }, h(PoolProvider, null, h(Probe)))));
    expect(spy).not.toHaveBeenCalled();
    expect(seen).toBe(NO_POOLS);
  });
});
