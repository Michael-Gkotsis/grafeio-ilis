// The penalty of a στέλεχος: the command, the ΗΔ / ΗΚΑΙ line in its three forms and the kinds of the dialog. Made-up names.
import { describe, expect, it } from 'vitest';
import { cadrePunBare } from '../src/core/hkai/hkaiCadreChanges';
import type { AppState } from '../src/core/model/state';
import { cadrePunKinds, punDraftOf, punOfDraft } from '../src/renderer/features/cadre-edit/model/punDraft';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { cadreStatusOn } from '../src/core/cadre/cadre';
import { apply, type Command } from '../src/shared/commands';
import { fakeState } from './fixtures';

const DAY = '2027-03-01';
let n = 0;
const run = (s: AppState, c: unknown) => apply(s, c as Command, { today: DAY, newId: () => 'x' + ++n }).state;
const world = (): AppState => {
  const s = fakeState(4);
  s.cadreList = [{ id: 'c1', rank: 'ΛΧΙΑΣ', last: 'ΔΟΚΙΜΟΣ', first: 'ΔΕΛΤΑ', active: true }] as never;
  s.cadreAbs = [];
  return s;
};
const add = (s: AppState, pun?: object, kind = 'tim') =>
  run(s, {
    t: 'addCadreAbs',
    abs: { cid: 'c1', kind, from: DAY, to: '2027-03-03', ...(pun ? { pun } : {}) },
    replace: true,
  });
const line = (pun?: object) =>
  cadrePunBare(add(world(), pun), DAY, () => true)
    .map((l) => l.map((x) => x.t).join(''))
    .join('|');

describe('the paper line', () => {
  it('with no kind it is as before', () => {
    expect(line({ by: 'ΛΧΙΑ ΔΟΚΙΜΙΟ' })).toBe(line());
    expect(line()).not.toContain('ΤΙΜΩΡΗΘΗΚΕ');
  });
  it('with a kind only: the kind takes the place of the label', () => {
    expect(line({ kind: 'Κράτηση' })).toMatch(/ΔΟΚΙΜΟΣ ΔΕΛΤΑ: ΚΡΑΤΗΣΗ ΑΠΟ .*01 ΜΑΡ 27 .*03 ΜΑΡ 27\.$/);
  });
  it('with «από ποιον» or a reason: the sentence, empty parts left out', () => {
    const t = line({ kind: 'Κράτηση', by: 'ΛΧΙΑ ΔΟΚΙΜΙΟ' });
    expect(t).toContain('ΤΙΜΩΡΗΘΗΚΕ');
    expect(t).toContain('ΔΟΚΙΜΙΟ');
    expect(t).not.toContain('ΔΙΟΤΙ');
    expect(line({ kind: 'Κράτηση', reason: 'απουσίασε' })).toContain('ΔΙΟΤΙ ΑΠΟΥΣΙΑΣΕ');
    expect(line({ kind: 'Κράτηση', reason: 'απουσίασε' })).not.toContain('……');
  });
  it('Επίπληξη has no number of days', () => {
    expect(line({ kind: 'Επίπληξη', by: 'ΛΧΙΑ ΔΟΚΙΜΙΟ' })).toContain('ΜΕ ΕΠΙΠΛΗΞΗ');
  });
});

describe('the command', () => {
  it('keeps `pun` for a penalty and drops it for another column', () => {
    expect(add(world(), { kind: 'Κράτηση', lvl: 'ypo' }).cadreAbs![0].pun).toEqual({ kind: 'Κράτηση', lvl: 'ypo' });
    expect(add(world(), { kind: 'Κράτηση' }, 'ka').cadreAbs![0].pun).toBeUndefined();
  });
});

describe('Επίπληξη is only a record', () => {
  it('he counts as present, keeps his other statuses and the record stays in the list', () => {
    const s = add(add(world(), undefined, 'ka'), { kind: 'Επίπληξη' });
    expect(s.cadreAbs).toHaveLength(2);
    expect(cadreStatusOn(s, 'c1', DAY)?.col).toBe('ka');
    const only = add(world(), { kind: 'Επίπληξη' });
    expect(cadreStatusOn(only, 'c1', DAY)).toBeUndefined();
    expect(hkaiCounts(only, DAY).avail).toBe(hkaiCounts(world(), DAY).avail);
  });
  it('a later leave does not cut it', () => {
    const s = add(add(world(), { kind: 'Επίπληξη' }), undefined, 'ka');
    expect(s.cadreAbs!.map((a) => a.kind)).toEqual(['tim', 'ka']);
  });
});

describe('the dialog', () => {
  it('offers the four of the law first, never στέρηση εξόδου', () => {
    expect(cadrePunKinds(undefined, '')).toEqual(['Επίπληξη', 'Περιορισμός', 'Κράτηση', 'Φυλάκιση']);
    expect(cadrePunKinds({ punKinds: { add: [{ name: 'Δική μου' }] } }, '')).toContain('Δική μου');
    expect(cadrePunKinds(undefined, 'Παλιά')).toContain('Παλιά');
  });
  it('stores only what is filled', () => {
    expect(punOfDraft(punDraftOf())).toBeUndefined();
    expect(punOfDraft({ ...punDraftOf(), kind: 'Κράτηση', by: ' ' })).toEqual({ kind: 'Κράτηση' });
    expect(punOfDraft(punDraftOf({ on: DAY }))).toBeUndefined();
  });
});
