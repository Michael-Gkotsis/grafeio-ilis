// What the leave card, its window and the settings say about the days of last year (Michael 25/12/2026). Made-up names.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { quotaBalances } from '../src/core/cadre/balance';
import type { CadreGrant } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';
import { ruleRows } from '../src/renderer/pages/settings/model/cadreLeaveRulesView';
import { countedPrev, prevEnded, prevTxt } from '../src/renderer/widgets/cadre-sheet/model/leavePrev';
import { LeaveTab } from '../src/renderer/widgets/cadre-sheet/ui/LeaveTab';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
let state: AppState;
let cid: string;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
  cid = world.state.cadreList.find((x) => x.active)!.id;
  const rec = (id: string, from: string, to: string) => ({ id, cid, kind: 'ka', from, to });
  state = {
    ...world.state,
    cadreGrants: [],
    // 10 days left from 2026, 3 of them taken in January
    cadreAbs: [rec('a', '2026-06-01', '2026-06-20'), rec('b', '2027-01-11', '2027-01-13')],
  };
});
const typed = (days: number): CadreGrant => ({ id: 'g', cid, year: 2027, quota: 'ka', days, kind: 'carry' });
const bal = (year: number, today: string, s = state) => quotaBalances(s, cid, year, undefined, today)[0];
const tab = (year: number, s = state) =>
  H.renderIn(
    { ...world, state: s, store: { ...world.store, state: s } },
    'cadre',
    {},
    createElement(LeaveTab, {
      c: s.cadreList.find((x) => x.id === cid)!,
      year,
      setYear: () => {},
      years: [2026, 2027],
      onApal: () => {},
    }),
  )
    .replace(/<!-- -->/g, '')
    .replace(/\s*\n\s*/g, ' ');

describe('the words of the tile', () => {
  it('up to the last day: how many there were, up to when, how many are left', () => {
    expect(prevTxt(bal(2027, '2027-01-20'), 2027, '2027-01-20')).toBe('+ 10 από το 2026 ως 31/01 (μένουν 7)');
    expect(prevEnded(bal(2027, '2027-01-20'), 2027, '2027-01-20')).toBe('');
  });
  it('after it: only the days taken, and what ended', () => {
    expect(prevTxt(bal(2027, '2027-02-01'), 2027, '2027-02-01')).toBe('+ 3 από το 2026');
    expect(prevEnded(bal(2027, '2027-02-01'), 2027, '2027-02-01')).toBe('7 μέρες του 2026 έληξαν στις 31/01');
  });
  it('without a last day they never end', () => {
    const s = { ...state, settings: { ...state.settings, cadreLeaveRules: { ka: { carryUntil: null } } } };
    expect(prevTxt(bal(2027, '2027-08-01', s), 2027, '2027-08-01')).toBe('+ 10 από το 2026 (μένουν 7)');
    expect(prevEnded(bal(2027, '2027-08-01', s), 2027, '2027-08-01')).toBe('');
  });
});

describe('the card', () => {
  it('shows the count of the app on the button and no fix when nothing is written by hand', () => {
    const out = tab(2027);
    expect(out).toContain('Υπόλοιπο από πέρσι: 10');
    expect(out).not.toContain('Όπως τις μετρά η εφαρμογή');
    expect(tab(2026)).toMatch(/πήρε 23\s*\(3 το 2027\)/);
  });
  it('a number written by hand has the button that goes back to the count', () => {
    const s = { ...state, cadreGrants: [typed(2)] };
    const out = tab(2027, s);
    expect(out).toContain('Υπόλοιπο από πέρσι: 2');
    expect(out).toContain('Η εφαρμογή μετρά 10.');
    expect(out).toContain('Όπως τις μετρά η εφαρμογή');
    expect(countedPrev([bal(2027, '2027-01-20', { ...state, cadreGrants: [typed(10)] })], 'ka')).toBeUndefined();
  });
});

describe('Κανόνες αδειών στελεχών', () => {
  const sentence = (carryUntil?: string | null) =>
    ruleRows(carryUntil === undefined ? {} : { cadreLeaveRules: { ka: { carryUntil } } })[0].sentence;
  it('says up to when last year’s days hold', () => {
    expect(sentence()).toContain('οι μέρες από πέρσι φεύγουν πρώτες ως 31/01');
    expect(sentence('03-31')).toContain('φεύγουν πρώτες ως 31/03');
    expect(sentence(null)).toContain('φεύγουν πρώτες όλη τη χρονιά');
  });
});
