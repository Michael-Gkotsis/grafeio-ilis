// In a total («Όλη η Μονάδα») a στέλεχος has the leave balance and the απαλλαγές his own office shows, whatever the
// higher office's settings are. Made-up names.
import { describe, expect, it } from 'vitest';
import { apalLedger, apalLeft, leaveCols, quotaBalances, summaries } from '../src/core/cadre/balance';
import { readyLeaveTiles } from '../src/core/cadre/leaveTiles';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org';
import type { Office } from '../src/core/org/types';
import { apply, type Command } from '../src/shared/commands';

let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2027-01-04', newId: () => 'n' + ++n }).state;
const TODAY = '2027-01-20';

function company(cfg: Partial<AppState['settings']>): AppState {
  let s = emptyState();
  s.settings = { ...s.settings, ...cfg };
  s = run(s, {
    t: 'saveCadre',
    cadre: { rank: 'ΛΟΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'ΑΛΦΑΣ', origin: 'ΣΜΥ' },
  });
  const cid = s.cadreList![0].id;
  s = run(s, { t: 'addCadreAbs', abs: { cid, kind: 'ka', from: '2026-06-01', to: '2026-06-20', note: '' } });
  s = run(s, { t: 'addCadreAbs', abs: { cid, kind: 'ka', from: '2027-01-04', to: '2027-01-17', note: '' } });
  return run(s, { t: 'addCadreAbs', abs: { cid, kind: 'apal', from: '2027-01-19', to: '2027-01-19', note: '' } });
}

const CASES: [string, Partial<AppState['settings']>][] = [
  ['working days', { cadreLeave: { count: 'working' } }],
  ['a shorter last day for last year', { cadreLeaveRules: { ka: { carryUntil: '01-10' } } }],
  [
    'another quota, no ΑΜΔ',
    { cadreLeave: { quotas: [{ id: 'ka', name: 'Κανονική άδεια', perYear: 25, kinds: ['ka'], all: true }] } },
  ],
  ['a holiday of its own', { holidays: { '2027-01-05': 'Χ' }, cadreLeave: { count: 'working' } }],
];

describe('a total counts a στέλεχος by his office', () => {
  it.each(CASES)('%s', (_name, cfg) => {
    const own = company(cfg);
    const office = { id: 'k1', name: '1ος Λόχος', level: 'company' } as Office;
    const total = mergeStates([{ office, state: own }], emptyState().settings);
    const [a, b] = [own.cadreList![0], total.cadreList![0]];
    const bals = (s: AppState, cid: string) =>
      quotaBalances(s, cid, 2027, undefined, TODAY).map((x) => [x.quota.id, x.entitled, x.used, x.left]);
    expect(bals(total, b.id)).toEqual(bals(own, a.id));
    expect(apalLeft(total, b, 2027, TODAY)).toBe(apalLeft(own, a, 2027, TODAY));
    expect(apalLedger(total, b, TODAY).map((r) => r.left)).toEqual(apalLedger(own, a, TODAY).map((r) => r.left));
    expect(readyLeaveTiles(total, b.id, 2027, TODAY)).toEqual(readyLeaveTiles(own, a.id, 2027, TODAY));
    const cols = (s: AppState) => leaveCols(s, summaries(s, 2027, TODAY)).map((q) => q.id);
    expect(cols(total)).toEqual(cols(own));
  });
});
