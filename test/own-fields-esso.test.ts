// «Νέα ΕΣΣΟ…» keeps the office's own data: own fields of the cards, saved views, orders between offices.
// The numbers of the soldiers start again from 1, so nothing may stay that names a man who goes. Fake names only.
import { describe, expect, it } from 'vitest';
import { freshState } from '../src/core/esso/esso';
import type { AppState } from '../src/core/model/state';
import type { OwnField } from '../src/core/model/ownField';
import type { SavedView } from '../src/core/model/tableView';
import { fakeState } from './fixtures';

const E = { s: 'Δ', y: 2026 } as const;
const next = (s: AppState, stay: number[] = []) => freshState(s, E, '2026-10-17', '/new', undefined, new Set(stay));

const field: OwnField = {
  id: 'f1',
  desk: 'main',
  name: 'Δίπλωμα',
  kind: 'text',
  who: 'pc',
  hidden: true,
  vals: { 'p:1': 'Β', 'p:2': 'Γ', 'c:abc': 'Δ' },
};

const view = (id: string, def: object): SavedView => ({
  id,
  name: id,
  at: '2026-10-01',
  share: 'mine',
  def: { v: 1, row: { by: 'person' }, cols: ['f.rank'], period: { k: 'today' }, ...def },
});
const views: SavedView[] = [
  view('all', {}),
  view('picked', { who: [[{ f: 'f.man', op: 'is', v: ['1', '2'] }]] }),
  view('compared', { cmp: { by: 'person', ids: [2, 3] } }),
  view('ownRow', {
    ownRows: [{ id: 'row:abcdef', name: 'Α+Β', kind: 'sum', f: { t: 'col', id: 'p3' } }],
  }),
  view('hidden', { hide: ['p1', 'p2', 'office1/p3', 'g:x'] }),
  { ...view('newer', {}), def: { v: 99 } },
];

/** How each key of the state goes into a new series. A new key does not compile until someone decides. */
type Rule = 'keep' | 'stayers' | 'reset';
const RULES: Record<Exclude<keyof AppState, 'joined'>, Rule> = {
  rules: 'keep',
  settings: 'keep',
  cadreList: 'keep',
  cadreAbs: 'keep',
  cadreNoDuty: 'keep',
  cadreDuties: 'keep',
  cadreDutyOf: 'keep',
  cadreGrants: 'keep',
  assets: 'keep',
  assetLog: 'keep',
  ownFields: 'keep',
  weaponPlans: 'keep',
  tableViews: 'keep',
  ordersIn: 'keep',
  ordersOut: 'keep',
  people: 'stayers',
  roomPlans: 'stayers',
  statuses: 'stayers',
  guards: 'stayers',
  caps: 'stayers',
  baseline: 'stayers',
  dutyHand: 'stayers',
  requests: 'stayers',
  notes: 'stayers',
  dutyLog: 'stayers',
  weaponLog: 'stayers',
  dutyOnce: 'stayers',
  outStay: 'stayers',
  outNotes: 'stayers',
  imer: 'stayers',
  backFix: 'stayers',
  dayPlan: 'stayers',
  nightTraining: 'stayers',
  gone: 'reset',
  proposals: 'reset',
  deskClash: 'reset',
  paperLog: 'reset',
  wishes: 'stayers',
  apart: 'stayers',
  printed: 'reset',
  hkaiManual: 'reset',
  dutyFix: 'reset',
  hd: 'reset',
  lastExpire: 'reset',
};

describe('Νέα ΕΣΣΟ: τα δεδομένα του γραφείου', () => {
  it('κάθε «keep» μένει όπως ήταν', () => {
    const mark = (k: string) => [{ id: k, vals: {}, def: { v: 99 } }];
    const s = fakeState(3) as unknown as Record<string, unknown>;
    const kept = Object.entries(RULES).filter(([k, r]) => r === 'keep' && k !== 'settings' && k !== 'rules');
    for (const [k] of kept) s[k] = k === 'cadreDutyOf' ? { c1: { group: 'Α' } } : mark(k);
    const out = next(s as unknown as AppState) as unknown as Record<string, unknown>;
    for (const [k] of kept) expect(out[k], k).toEqual(s[k]);
    expect(out.rules).toEqual(s.rules);
  });

  it('χωρίς κανέναν να μένει: τα πεδία μένουν, οι τιμές των στρατιωτών φεύγουν', () => {
    const out = next({ ...fakeState(3), ownFields: [field] });
    expect(out.ownFields).toEqual([{ ...field, vals: { 'c:abc': 'Δ' } }]);
  });

  it('με όσους μένουν: μόνο οι δικές τους τιμές', () => {
    const out = next({ ...fakeState(3), ownFields: [field] }, [2]);
    expect(out.ownFields![0].vals).toEqual({ 'p:2': 'Γ', 'c:abc': 'Δ' });
  });

  it('προβολή για συγκεκριμένους άνδρες μένει μόνο αν μένουν όλοι τους', () => {
    const s = { ...fakeState(3), tableViews: views };
    expect(next(s).tableViews!.map((v) => v.id)).toEqual(['all', 'hidden', 'newer']);
    expect(next(s, [1, 2]).tableViews!.map((v) => v.id)).toEqual(['all', 'picked', 'hidden', 'newer']);
    expect(next(s, [1, 2, 3]).tableViews).toEqual(views);
  });

  it('οι κρυφές γραμμές όσων φεύγουν βγαίνουν από την προβολή', () => {
    const hidden = (stay: number[]) =>
      (
        next({ ...fakeState(3), tableViews: views }, stay).tableViews!.find((v) => v.id === 'hidden')!.def as {
          hide: string[];
        }
      ).hide;
    expect(hidden([])).toEqual(['g:x']);
    expect(hidden([2])).toEqual(['p2', 'g:x']);
  });

  it('κλειδιά που λείπουν συνεχίζουν να λείπουν, οι προτάσεις φεύγουν', () => {
    const out = next({ ...fakeState(2), proposals: [] });
    for (const k of ['ownFields', 'wishes', 'apart', 'tableViews', 'ordersIn', 'ordersOut', 'proposals']) expect(k in out, k).toBe(false);
  });
});
