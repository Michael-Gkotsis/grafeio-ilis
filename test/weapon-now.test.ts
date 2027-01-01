// New look of «Οπλισμός», step 3: ONE function says what a weapon is doing now (`nowReader`) and one list is its history
// (`assetTimeline`). Before this the register did not say that a weapon was out. Fake names and numbers only.
import { describe, expect, it } from 'vitest';
import { assetTimeline, nowReader } from '../src/core/assets/weaponNow';
import { registry } from '../src/core/assets/assets';
import { weaponInfo } from '../src/core/weapons/weaponInfo';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2026-12-10';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'n' + ++n }).state;
const add = (s: AppState, a: object) =>
  run(s, { t: 'saveAsset', asset: { cat: 'tyfekia', type: 'G3A3', state: 'ok', ...a } as never, date: D });
const reader = (s: AppState, hm = '12:00') => nowReader(s, weaponInfo(s, D, hm));
const row = (s: AppState, no: string) => registry(s).find((r) => r.a.no === no)!;

const base = (): { s: AppState; pid: number } => {
  let s = fakeState(4);
  const pid = s.people.find((p) => p.active)!.id;
  s = run(s, { t: 'setWeapons', changes: [{ pid, weapon: 'ΤΣΤ-1', wtype: 'G3A3' }] });
  s = add(s, { no: 'ΤΣΤ-2' });
  s = add(s, { no: 'ΔΙ-1', cat: 'diopt', type: 'Διόπτρα' });
  return { s, pid };
};

describe('nowReader', () => {
  it('a weapon in its place is ΕΝΤΟΣ, material is «Λειτουργικό»', () => {
    const { s } = base();
    expect(reader(s)(row(s, 'ΤΣΤ-2'))).toMatchObject({ k: 'in', word: 'ΕΝΤΟΣ' });
    expect(reader(s)(row(s, 'ΔΙ-1'))).toMatchObject({ k: 'in', word: 'Λειτουργικό' });
  });
  it('a move with no entry says ΕΚΤΟΣ with the reason; after the entry the weapon is in again', () => {
    let { s, pid } = base();
    s = run(s, { t: 'weaponOut', pids: [pid], reason: 'ΒΟΛΗ', day: D, time: '09:10' });
    const now = reader(s)(row(s, 'ΤΣΤ-1'));
    expect(now).toMatchObject({ k: 'out', word: 'ΕΚΤΟΣ', why: 'ΒΟΛΗ' });
    expect(now.move?.outTime).toBe('09:10');
    s = run(s, { t: 'weaponIn', ids: [now.move!.id], day: D, time: '11:00' });
    expect(reader(s)(row(s, 'ΤΣΤ-1')).k).toBe('in');
  });
  it('the state of the register shows for a weapon that did not leave', () => {
    let s = base().s;
    s = { ...s, assets: s.assets!.map((a) => (a.no === 'ΤΣΤ-2' ? { ...a, state: 'repair', why: 'σκανδάλη' } : a)) };
    expect(reader(s)(row(s, 'ΤΣΤ-2'))).toMatchObject({ k: 'repair', word: 'Προς επισκευή', why: 'σκανδάλη' });
  });
});

describe('assetTimeline', () => {
  it('puts the events of the register and the exits and returns of the weapon in one list, newest first', () => {
    let { s, pid } = base();
    const r = row(s, 'ΤΣΤ-1');
    s = run(s, { t: 'assetBulk', items: [{ id: r.key, base: r.a }], op: { k: 'maint', note: 'Χ' }, date: D });
    s = run(s, { t: 'weaponOut', pids: [pid], reason: 'ΒΟΛΗ', day: D, time: '09:10' });
    const id = reader(s)(row(s, 'ΤΣΤ-1')).move!.id;
    s = run(s, { t: 'weaponIn', ids: [id], day: D, time: '11:00' });
    const t = assetTimeline(row(s, 'ΤΣΤ-1'), s.assetLog, s.weaponLog);
    expect(t.slice(0, 2).map((e) => [e.time, e.text.split(',')[0]])).toEqual([
      ['11:00', 'Είσοδος'],
      ['09:10', 'Έξοδος για ΒΟΛΗ'],
    ]);
    expect(t.length).toBeGreaterThan(2); // the events of the register follow
    expect(new Set(t.map((e) => e.key)).size).toBe(t.length);
    // the log itself is not changed
    expect(s.weaponLog).toHaveLength(1);
  });
  it('material has no weapon moves', () => {
    const { s } = base();
    const moves = [{ id: 'm', pid: 1, weapon: 'ΔΙ-1', reason: 'Χ', outDay: D, outTime: '08:00' }];
    const t = assetTimeline(row(s, 'ΔΙ-1'), s.assetLog, moves as never);
    expect(t.some((e) => e.text.startsWith('Έξοδος'))).toBe(false);
  });
});
