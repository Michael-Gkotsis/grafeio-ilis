// «Υπηρεσίες» and «Εξοδούχοι» of a total (step 5a): every office's numbers are the ones it shows on its own screen, a
// man of an office below on a seat of the unit counts once, and the two pages have nothing that writes.
// biome-ignore-all format: dense test code, one line per check
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { activePeople, postsOn } from '../src/shared/rules';
import { awayAtOut } from '../src/shared/outsStay';
import { isSat } from '../src/shared/weekend';
import type { AppState } from '../src/core/model/state';
import { mergeStates, remapPid, type OrgFile } from '../src/core/org';
import { autoOutsOn, withAutoOuts } from '../src/core/outs/autoOut';
import { officesOf } from '../src/core/outs/homeStates';
import { emptyOn } from '../src/renderer/pages/guard/model/guardView';
import { dutyTotals, officeCells as seatCells, officeDuties, seatCounts } from '../src/renderer/pages/guard/model/totalDay';
import { goingCounts, officeOuts, outTotals } from '../src/renderer/pages/outs/model/totalOuts';
import { countOf, outCounts, savedOuts, type AwayMap } from '../src/renderer/pages/outs/model/view';
import { GuardTotal } from '../src/renderer/pages/guard/ui/GuardTotal';
import { OutsTotal } from '../src/renderer/pages/outs/ui/OutsTotal';
import { sumCells, tableRows } from '../src/renderer/widgets/office-table';
import { officeNodes } from '../src/core/org';
import { OrgCtx, ScopeCtx, type OrgValue, type ScopeValue } from '../src/renderer/shared/model';
import * as H from './support/screens-harness';
import { DAYS, SELF, office, officeState, world } from './support/joined-world';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));

// 1: automatic exit holders. 2: its own set of services. 3: no duty ever.
function offices() {
  const auto = officeState(11);
  auto.settings = { ...auto.settings, autoOut: { from: DAYS[0] } };
  const own = officeState(12);
  const b = own.settings.blocks;
  own.settings = { ...own.settings, blocks: [...b.slice(0, 2), { ...b[b.length - 1], id: 'own1', name: 'ΔΙΚΗ ΤΟΥΣ', posts: [1, 2, 3].map(i => ({ k: 'own1s' + i, label: 'Ο' + i, short: 'Ο' + i })) }] };
  own.guards = Object.fromEntries(DAYS.map(d => [d, { own1s1: 1, own1s3: 2 }]));
  const none = officeState(13);
  none.guards = {};
  return [auto, own, none];
}

const join = (states: AppState[]) => {
  const all = states.map((state, i) => ({ office: office(i + 1), state, slot: i }));
  return mergeStates(all, states[0].settings, { self: SELF, rules: states[0].rules });
};

/** What the own «Εξοδούχοι» screen of an office counts (model/useOuts.ts). */
function ownOuts(s: AppState, d: string) {
  const draft = savedOuts(withAutoOuts(s, d).statuses, d, isSat(d));
  const people = activePeople(s);
  const aways: AwayMap = new Map(people.flatMap(p => { const st = awayAtOut(s, d, p.id); return st ? [[p.id, { st, note: '' }] as const] : []; }));
  const { stayN, awayN } = outCounts(s, d, people, {}, aways, draft);
  return { counts: { out: countOf(draft, 'OUT'), dn: countOf(draft, 'DN'), dnsk: countOf(draft, 'DNSK'), stay: stayN, away: awayN }, pids: Object.keys(draft).map(Number).sort((a, b) => a - b) };
}

describe('«Υπηρεσίες» of a total', () => {
  const states = offices();
  const joined = join(states);
  it('each office: the seats of its own services and the empty ones of its own screen; no duty ever = «—»', () => {
    for (const d of DAYS) {
      const list = officeDuties(joined, d);
      const cells = seatCells(list);
      for (const [i, s] of states.slice(0, 2).entries()) {
        const seats = postsOn(s.settings, d).length;
        expect(cells.get('c' + (i + 1)), d).toEqual([seats, seats - emptyOn(s, d), emptyOn(s, d)]);
        expect(list[i].rows.filter(r => !r.cadre)).toHaveLength(seats);
        expect(seatCounts(d)(joined).get('c' + (i + 1))).toBe(seats - emptyOn(s, d));
      }
      expect(cells.get('c3')).toEqual(['—', '—', '—']);
      expect(list[2].rows.every(r => r.cadre)).toBe(true);
      const t = dutyTotals(list);
      expect([t.seats, t.filled, t.empty]).toEqual(sumCells([...cells.values()]));
    }
  });
  it('one office below is read as it shows itself, also with no duty ever', () => {
    const s = states[2];
    const [o] = officeDuties(s, DAYS[0]);
    expect(o.seats).toBe(postsOn(s.settings, DAYS[0]).length);
    expect(o.seats - o.filled).toBe(emptyOn(s, DAYS[0]));
  });
  it('the cadre duties of the day are rows of their office and never seats', () => {
    for (const d of DAYS) {
      const list = officeDuties(joined, d);
      for (const [i, s] of states.entries()) expect(list[i].rows.filter(r => r.cadre).map(r => r.cadre!.id)).toEqual((s.cadreDuties ?? []).filter(x => x.date === d && !x.via).map(x => 'c' + (i + 1) + ':' + x.cid));
    }
  });
  it('a man of an office below on a seat of the unit counts once, in the unit', () => {
    const { all, joined: j } = world(2);
    for (const d of DAYS) {
      const list = officeDuties(j, d);
      for (const [i, o] of list.entries()) {
        expect(o.filled, d + ' ' + o.id).toBe(Object.keys(all[i].state.guards[d]).filter(k => postsOn(all[i].state.settings, d).some(p => p.k === k)).length);
        expect(o.rows.filter(r => !r.cadre && !r.empty).every(r => r.person)).toBe(true);
      }
    }
  });
});

describe('«Εξοδούχοι» of a total', () => {
  const states = offices();
  const joined = join(states);
  it('each office: the counts and the men of its own screen, with its automatic exits', () => {
    let autos = 0;
    for (const d of DAYS) {
      const list = officeOuts(joined, d);
      for (const [i, s] of states.entries()) {
        const own = ownOuts(s, d);
        expect(list[i].counts, d + ' c' + (i + 1)).toEqual(own.counts);
        expect(list[i].rows.map(r => r.person.id).sort((a, b) => a - b)).toEqual(own.pids.map(p => remapPid(i, p)));
        expect(officeOuts(s, d)[0].counts).toEqual(own.counts);
        expect(goingCounts(d)(joined).get('c' + (i + 1))).toBe(own.pids.length);
      }
      autos += autoOutsOn(states[0], d).outs.size;
      expect(list[0].rows.filter(r => r.auto).length).toBe(autoOutsOn(states[0], d).outs.size);
      expect(outTotals(list).out).toBe(list.reduce((n, o) => n + o.counts.out, 0));
    }
    expect(autos).toBeGreaterThan(0);
  });
  it('the own office alone is read live, as at home', () => {
    const s = states[0];
    const part = join([s]).joined!;
    const live = { ...s, joined: { ...part, parts: [{ ...part.parts[0], own: true as const }] } };
    expect(officesOf(live)[0].state.joined).toBeUndefined();
    expect(officeOuts(live, DAYS[2])[0].counts).toEqual(ownOuts(s, DAYS[2]).counts);
  });
});

describe('the two pages', () => {
  let w: H.World;
  let joined: AppState;
  const child = (i: number) => ({ ...office(i), last: { at: '2026-12-09T09:00', file: 'a' } });
  const ORG: OrgFile = { self: { id: SELF, level: 'unit', name: 'Μονάδα' }, children: [child(1), child(2), child(3)], remindDays: 1 };
  beforeAll(async () => {
    H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); w = await H.makeWorld();
    const j = world(2).joined;
    const pids = j.people.filter((p) => p.active).slice(0, 4).map((p) => p.id);
    joined = { ...j, statuses: [...j.statuses, ...pids.map((pid, i) => ({ id: 'o' + i, pid, type: i % 2 ? ('DN' as const) : ('OUT' as const), from: DAYS[3], to: DAYS[3] }))] };
  });
  const render = (screen: ComponentType<object>, view: string, params: Record<string, unknown>, state: AppState, all: boolean) => {
    const scope: ScopeValue = { office: all ? null : child(1), all: all ? [child(1), child(2), child(3)] : null, loading: false, setScope() {}, notice: null, closeNotice() {} };
    const el = createElement(OrgCtx.Provider, { value: { org: ORG, loaded: true } as unknown as OrgValue }, createElement(ScopeCtx.Provider, { value: scope }, createElement(screen)));
    return H.renderIn({ ...w, store: { ...w.store, state } }, view, params, el);
  };
  it('«Υπηρεσίες» of a total: counters, table, list with the office; nothing that writes or prints', () => {
    const h = render(GuardTotal, 'guard', { guardDate: DAYS[3] }, joined, true);
    for (const x of ['Θέσεις', 'Συμπληρωμένες', 'Κενές', 'officetable', 'totallist__table']) expect(h).toContain(x);
    // the office of a row is next to the name
    expect(h.slice(h.indexOf('totallist__table'))).toMatch(/ui-badge[^>]*>\s*2ος Λόχος/);
    for (const x of ['Συμπλήρωσε', 'paper-dock', 'Δες το χαρτί', 'Βάλε άτομο']) expect(h).not.toContain(x);
    expect((h.match(/<tr>/g) || []).length).toBeLessThan(100);
  });
  it('«Εξοδούχοι» of a total: counters, table, list; no Excel', () => {
    const h = render(OutsTotal, 'outs', { outDate: DAYS[3] }, joined, true);
    for (const x of ['Έξοδοι', 'Μένουν', 'Σε άδεια', 'officetable', 'Παρατήρηση']) expect(h).toContain(x);
    expect(h).not.toContain('Εξοδούχος');
    for (const x of ['Excel', 'paper-dock', 'Βγάλε όλους']) expect(h).not.toContain(x);
  });
  it('one office below: the same pages with no table and no office on the rows', () => {
    const s = offices()[0];
    for (const [screen, view] of [[GuardTotal, 'guard'], [OutsTotal, 'outs']] as const) {
      const h = render(screen as ComponentType<object>, view, {}, s, false);
      expect(h).toContain('totallist');
      expect(h).not.toContain('officetable');
      expect(h.slice(h.indexOf('totallist__table'))).not.toContain('Λόχος');
    }
  });
  it('a column no office keeps stays «—» in the lines of the table', () => {
    const values = new Map([['c1', ['—', '—', '—']]]);
    expect(tableRows(officeNodes(ORG, false), values, new Set()).map(l => l.cells)).toEqual([['—', '—', '—']]);
  });
});
