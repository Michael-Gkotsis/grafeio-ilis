// The weapons room of the offices below: the counts that travel up equal each office's own κάτοψη, and «Θέσεις όπλων»
// of a total.
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { armoryOf, planWeapons } from '../src/core/armory/places';
import { placesGearOf } from '../src/core/armory/placesGear';
import { registry } from '../src/core/assets/assets';
import { nowReader } from '../src/core/assets/weaponNow';
import { today } from '../src/core/lib/dates';
import type { Cadre } from '../src/core/model/cadreRecord';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org';
import { weaponInfo } from '../src/core/weapons/weaponInfo';
import { WeaponsTotal } from '../src/renderer/pages/weapons/ui/WeaponsTotal';
import { mockWeaponPlans } from '../src/renderer/shared/api/weaponPlansMock';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { fakePeople } from './fixtures';

const DAY = today();
const HM = '10:00';

/** Soldiers with weapons (places 1–3 and none), a στέλεχος at place 5, an unassigned weapon at a place on no plan. */
function office(drawn: boolean, people = 4): AppState {
  const s = emptyState();
  s.people = fakePeople(people).map((p, i) => ({
    ...p,
    active: true,
    weapon: 'W' + i,
    rack: i < 3 ? 'Α' : '',
    wpos: i < 3 ? String(i + 1) : '',
  }));
  const cadre = { id: 'k', pid: 900, active: true, rank: 'Λοχίας', last: 'ΝΙΚΟΥ', first: 'Α' };
  s.cadreList = [{ ...cadre, weapon: 'C1', rack: 'Α', wpos: '5' } as Cadre];
  s.assets = [{ id: 'u', cat: 'tyfekia', type: 'G3A3', no: 'U1', state: 'repair' }];
  if (drawn) s.weaponPlans = mockWeaponPlans(s);
  s.assets = [{ ...s.assets[0]!, rack: 'Ζ', wpos: '9' }];
  return s;
}

const own = (s: AppState) => {
  const weapons = planWeapons(s, registry(s, { day: DAY, hm: HM }), nowReader(s, weaponInfo(s, DAY, HM)));
  return { weapons, armory: armoryOf(s.weaponPlans ?? [], weapons) };
};

const states = [office(true), office(false, 6), office(true, 5)];
const offices = states.map((state, i) => ({
  office: { id: 'c' + (i + 1), level: 'company' as const, name: i + 1 + 'ος Λόχος' },
  state,
}));
const join = (list: typeof offices) => mergeStates(list, emptyState().settings, { today: DAY, hm: HM });

describe('the places of each office', () => {
  it('are those of its own κάτοψη', () => {
    const parts = join(offices).joined!.parts;
    for (const [i, s] of states.entries()) {
      const { weapons, armory } = own(s);
      const places = parts[i].gear!.places!;
      expect(places).toEqual(placesGearOf(s, DAY, HM));
      expect(places).toEqual({
        rooms: s.weaponPlans?.length ?? 0,
        places: armory.racks.reduce((n, r) => n + r.places, 0),
        weapons: armory.all,
        out: weapons.filter((w) => w.out).length,
        free: armory.racks.reduce((n, r) => n + r.free, 0),
        loose: armory.noPlace.length + armory.off.length,
      });
    }
    // a soldier's, a στέλεχος's and an unassigned weapon (out: repair; its place is on no plan)
    expect(parts[0].gear!.places).toMatchObject({ rooms: 1, weapons: 6, out: 1, loose: 2 });
    expect(parts[1].gear!.places).toMatchObject({
      rooms: 0,
      places: 0,
      free: 0,
      loose: parts[1].gear!.places!.weapons,
    });
  });

  it('are left out with no hour', () => {
    expect(mergeStates(offices, emptyState().settings, { today: DAY }).joined!.parts[0].gear!.places).toBeUndefined();
  });
});

const draw = (state: AppState) => {
  const scope = { office: null, all: offices.map((o) => o.office), loading: false } as unknown as ScopeValue;
  const store = { state, today: DAY } as unknown as StoreValue;
  const inside = createElement(StoreCtx.Provider, { value: store }, createElement(WeaponsTotal as () => ReactNode));
  return renderToStaticMarkup(createElement(ScopeCtx.Provider, { value: scope }, inside));
};

describe('«Θέσεις όπλων» of a total', () => {
  it('is not there while no office drew a room', () => {
    const none = offices.map((o) => ({ ...o, state: { ...o.state, weaponPlans: undefined } }));
    expect(draw(join(none))).not.toContain('Θέσεις όπλων');
    // the same page as with no hour at all
    expect(draw(join(none))).toBe(draw(mergeStates(none, emptyState().settings, { today: DAY })));
  });
});
