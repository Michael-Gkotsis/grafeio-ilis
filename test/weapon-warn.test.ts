// «Χωρίς αριθμό όπλου σε ένοπλη υπηρεσία» (Michael 6/12): warning only, in the fill result and in the calendar warnings
import { describe, expect, it } from 'vitest';
import { calWarns, warnKey } from '../src/core/cadre/calDuty';
import { NO_WEAPON_TXT, noWeaponWarn } from '../src/core/duty/weaponWarn';
import type { AppState } from '../src/shared/domain';
import { fillDay, postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-10-13';
const withWeapons = (s: AppState, numbered: number[]): AppState => ({
  ...s,
  people: s.people.map((p) => ({ ...p, weapon: numbered.includes(p.id) ? 'Γ' + p.id : '' })),
});
const armed = (s: AppState) => postsOf({ ...s.settings, phase: 'spen' }).find((x) => x.armed && x.kind !== 'ly')!;

describe('noWeaponWarn', () => {
  it('ένοπλη θέση, άτομο χωρίς αριθμό, η μονάδα έχει αριθμούς: προειδοποιεί', () => {
    const s = withWeapons(fakeState(12), [1, 2, 3]);
    expect(noWeaponWarn(s, 5, armed(s))).toBe(NO_WEAPON_TXT);
    expect(noWeaponWarn(s, 1, armed(s))).toBeNull();
  });
  it('η μονάδα δεν έχει κανέναν αριθμό: καμία προειδοποίηση', () => {
    const s = withWeapons(fakeState(12), []);
    expect(noWeaponWarn(s, 5, armed(s))).toBeNull();
  });
  it('άοπλη υπηρεσία ή άοπλη θέση ή άοπλος Λ/Υ: καμία προειδοποίηση', () => {
    const s = withWeapons(fakeState(12), [1]);
    const unarmed = postsOf(s.settings).find((x) => !x.armed && x.kind !== 'ly')!;
    expect(noWeaponWarn(s, 5, unarmed)).toBeNull();
    expect(noWeaponWarn(s, 5, { ...armed(s), armed: false, unarmed: true })).toBeNull();
    expect(noWeaponWarn(s, 5, { ...unarmed, kind: 'ly' })).toBeNull();
    expect(noWeaponWarn(s, 5, { ...armed(s), kind: 'ly' })).not.toBeNull();   // an armed Λ/Υ counts as armed
  });
});

describe('στη συμπλήρωση και στο ημερολόγιο', () => {
  it('το αποτέλεσμα της μέρας και το calWarns το λένε· η συμπλήρωση δεν αλλάζει', () => {
    const f = fakeState(30);
    const base = { ...f, settings: { ...f.settings, phase: 'spen' as const } };
    const s = withWeapons(base, [1]);
    const none = fillDay(withWeapons(base, []), D);
    const r = fillDay(s, D);
    expect(r.warn.some((w) => w.includes(NO_WEAPON_TXT))).toBe(true);
    expect(none.warn.some((w) => w.includes(NO_WEAPON_TXT))).toBe(false);
    expect(r.guards).toEqual(none.guards);
    const filled = { ...s, guards: r.guards };
    const w = calWarns(filled, [D], filled.people);
    expect([...w.cells.values()].some((v) => v.includes(NO_WEAPON_TXT))).toBe(true);
    const k = Object.keys(r.guards[D]).find((x) =>
      noWeaponWarn(
        filled,
        r.guards[D][x],
        postsOf(filled.settings).find((y) => y.k === x),
      ),
    );
    expect(k === undefined || w.cells.has(warnKey(r.guards[D][k], D))).toBe(true);
  });
});
