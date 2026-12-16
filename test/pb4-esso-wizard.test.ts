// biome-ignore-all format: dense test code, one line per check
// PB.4a: the series list of the wizard «Νέα ΕΣΣΟ» (next 4 + list items), the optional end of training and its row in «Λήξεις».
import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/core/model/state';
import { essoName, freshState } from '../src/core/esso/esso';
import { essoChoices, firstChoice, nextSeries } from '../src/core/esso/nextSeries';
import { endsOf } from '../src/core/ends/ends';
import { essoStartArgs } from '../src/renderer/pages/settings/model/essoView';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-16';
const names = (l: { s: string; y: number }[]) => l.map((e) => e.y + e.s);
const withList = (s: AppState, essos: { add?: { name: string }[]; hide?: string[] }): AppState => ({ ...s, settings: { ...s.settings, lists: { ...s.settings.lists, essos } as never } });
const base = (): AppState => ({ ...emptyState(), people: [], cadreList: [] });

describe('nextSeries', () => {
  it('goes Γ΄ → Δ΄ → Α΄ of the next year and gives 4', () => {
    expect(names(nextSeries({ s: 'Γ', y: 2026 }, TODAY))).toEqual(['2026Δ', '2027Α', '2027Β', '2027Γ']);
    expect(names(nextSeries({ s: 'Δ', y: 2026 }, TODAY))).toEqual(['2027Α', '2027Β', '2027Γ', '2027Δ']);
  });
  it('without a running series starts from the month of today', () => {
    expect(names(nextSeries(null, TODAY, 2))).toEqual(['2026Δ', '2027Α']);
  });
});

describe('essoChoices', () => {
  it('has the running series apart and the proposals after it, the first one is the default', () => {
    const c = essoChoices(base(), { s: 'Γ', y: 2026, from: '2026-09-17' }, TODAY);
    expect(c.now).toMatchObject({ s: 'Γ', y: 2026, from: '2026-09-17' });
    expect(names(c.next)).toEqual(['2026Δ', '2027Α', '2027Β', '2027Γ']);
    expect(essoName(firstChoice(c, TODAY))).toBe('Δ΄ ΕΣΣΟ 2026');
  });
  it('adds the items of the list once (no duplicates), drops old ones and texts that are no series', () => {
    const s = withList(base(), { add: ['2027 Α΄', '2029 Β΄', '2020 Α΄', 'τίποτα'].map((name) => ({ name })) });
    expect(names(essoChoices(s, { s: 'Γ', y: 2026 }, TODAY).next)).toEqual(['2026Δ', '2027Α', '2027Β', '2027Γ', '2029Β']);
  });
  it('leaves out a series the user hid, and opens on the next one that is left', () => {
    const s = withList(base(), { hide: ['2026 Δ΄'] });
    const c = essoChoices(s, { s: 'Γ', y: 2026 }, TODAY);
    expect(names(c.next)).toEqual(['2027Α', '2027Β', '2027Γ']);
    expect(firstChoice(c, TODAY)).toMatchObject({ s: 'Α', y: 2027 });
  });
  it('falls back to the plain next series when every proposal is hidden and the list is empty', () => {
    const c = { now: { s: 'Γ' as const, y: 2026 }, next: [] };
    expect(firstChoice(c, TODAY)).toMatchObject({ s: 'Δ', y: 2026 });
  });
});

describe('the end of training', () => {
  it('goes from the wizard to the settings of the new series, next to the first day', () => {
    const args = essoStartArgs({ s: 'Δ', y: 2026 }, 'C:\\a', null, null, undefined, '', '2027-02-05');
    expect(args.esso).toEqual({ s: 'Δ', y: 2026, end: '2027-02-05' });
    expect(essoStartArgs({ s: 'Δ', y: 2026 }, 'C:\\a', null, null, undefined).esso).toEqual({ s: 'Δ', y: 2026 });
    const st = freshState(fakeState(3), args.esso, TODAY, 'C:\\n');
    expect(st.settings.essos).toEqual({ s: 'Δ', y: 2026, from: TODAY, end: '2027-02-05' });
  });
  it('is not stored when it is empty, not a day, or before the first day', () => {
    for (const end of [undefined, '', 'αύριο', '2026-12-01']) {
      const st = freshState(fakeState(3), { s: 'Δ', y: 2026, end }, TODAY, 'C:\\n');
      expect(st.settings.essos).toEqual({ s: 'Δ', y: 2026, from: TODAY });
    }
  });
  it('is one row of «Λήξεις» (kind esso, no people) from 14 days before, not before', () => {
    const s = { ...fakeState(3), settings: { ...fakeState(3).settings, essos: { s: 'Δ' as const, y: 2026, from: '2026-11-01', end: '2027-01-15' } } };
    const near = endsOf(s, '2027-01-01', 30);
    expect(near).toHaveLength(1);
    expect(near[0]).toMatchObject({ kind: 'esso', what: 'Τέλος εκπαίδευσης', day: '2027-01-15', daysLeft: 14, who: [], refs: [{ t: 'essoEnd' }] });
    expect(near[0].step).toBeGreaterThanOrEqual(1);
    expect(endsOf(s, '2026-12-31', 30)[0].step).toBe(0);
    expect(endsOf(s, '2027-01-16', 30)).toHaveLength(0);
  });
  it('gives no row when the series has no end', () => {
    expect(endsOf(fakeState(3), TODAY, 30)).toHaveLength(0);
  });
});
