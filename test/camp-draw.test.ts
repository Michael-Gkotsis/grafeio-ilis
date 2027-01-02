// The pure rules of the drawing mode of «Στρατόπεδο»: the first plan, a new piece, ticks → links, seats, names.
//
// Covering for: src/renderer/widgets/camp/model/{draw,code}.ts.
import { describe, expect, it } from 'vitest';
import { campChoices } from '../src/core/camp/links';
import { CAMP_PIECES, CAMP_SIZE } from '../src/core/camp/pieces';
import { emptyState } from '../src/core/model/state';
import { codeProblem } from '../src/renderer/widgets/camp/model/code';
import {
  addPlace,
  campDayNow,
  hasPlace,
  makeCampItem,
  newCampPlan,
  PLACE_NAME,
  serviceSeats,
  toggleLink,
  withSeats,
} from '../src/renderer/widgets/camp/model/draw';

const ids = () => {
  let n = 0;
  return () => 'i' + ++n;
};
const { settings } = emptyState();
const choices = campChoices(settings);
const split = choices.find((c) => c.t === 'svc' && serviceSeats(settings, c.id).length > 1)!;
const other = choices.find((c) => c.t === 'svc' && c.id !== split.id)!;

const planWithPlace = () => {
  const newId = ids();
  const make = makeCampItem(newId);
  const plan = newCampPlan([], newId);
  const place = make({ id: '', k: 'place', x: 500, y: 500, w: 40, h: 40, label: PLACE_NAME });
  return { plan: { ...plan, items: [...plan.items, place] }, id: place.id, make };
};
const itemOf = (plan: ReturnType<typeof newCampPlan>, id: string) => plan.items.find((i) => i.id === id)!;

describe('a new plan', () => {
  it('starts with a closed fence of six points and a gate on its lower side', () => {
    const plan = newCampPlan([], ids());
    expect(plan).toMatchObject({ name: 'Στρατόπεδο', ...CAMP_SIZE });
    const [fence, gate] = plan.items;
    expect(fence).toMatchObject({ k: 'fence', closed: true });
    expect(fence!.pts).toHaveLength(6);
    expect(gate!.k).toBe('gate');
    expect(gate!.y + gate!.h / 2).toBe(fence!.y + fence!.h);
  });
  it('takes the first name no plan has', () => {
    const one = newCampPlan([], ids());
    const two = newCampPlan([one], ids());
    expect(two.name).toBe('Στρατόπεδο 2');
    expect(newCampPlan([two], ids()).name).toBe('Στρατόπεδο');
  });
});

describe('a new piece', () => {
  const make = makeCampItem(ids());
  const bare = (k: string) => {
    const def = CAMP_PIECES.find((d) => d.k === k)!;
    return { id: '', k, x: 100, y: 100, w: def.w, h: def.h };
  };
  it('gives a line its points: fence closed, road two, route three', () => {
    expect(make(bare('fence'))).toMatchObject({ closed: true, w: 300, h: 200 });
    expect(make(bare('fence')).pts).toHaveLength(4);
    expect(make(bare('road')).pts).toHaveLength(2);
    expect(make(bare('route')).pts).toHaveLength(3);
    expect(make(bare('route')).closed).toBeUndefined();
    expect(make(bare('building')).pts).toBeUndefined();
  });
  it('is a copy with none of the links, phone or note', () => {
    const copy = make({
      ...bare('place'),
      id: 'old',
      phone: '1',
      note: 'x',
      links: [{ t: 'svc', id: 'a', name: 'A' }],
    });
    expect(copy.id).not.toBe('old');
    expect(copy).not.toHaveProperty('links');
    expect(copy).not.toHaveProperty('phone');
    expect(copy).not.toHaveProperty('note');
  });
});

describe('the services of a place', () => {
  it('the first tick names a place that has the default name, the next one does not', () => {
    const { plan, id } = planWithPlace();
    const first = toggleLink(plan, id, split);
    expect(itemOf(first, id)).toMatchObject({ label: split.name, links: [{ t: 'svc', id: split.id }] });
    const second = toggleLink(first, id, other);
    expect(itemOf(second, id).label).toBe(split.name);
    expect(itemOf(second, id).links).toHaveLength(2);
    expect(hasPlace(second, other)).toBe(true);
    expect(hasPlace(toggleLink(second, id, other), other)).toBe(false);
  });
  it('keeps a name the user gave', () => {
    const { plan, id } = planWithPlace();
    const named = { ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, label: 'Πύργος' } : i)) };
    expect(itemOf(toggleLink(named, id, split), id).label).toBe('Πύργος');
  });
  it('keeps a link of a kind it does not know', () => {
    const { plan, id } = planWithPlace();
    const odd = { t: 'later', id: 'z', name: 'Z' } as never;
    const stored = { ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, links: [odd] } : i)) };
    expect(itemOf(toggleLink(stored, id, split), id).links).toContain(odd);
  });
  it('writes only some seats, and no list when all are chosen', () => {
    const { plan, id } = planWithPlace();
    const on = toggleLink(plan, id, split);
    const keys = serviceSeats(settings, split.id).map((p) => p.k);
    const some = withSeats(on, id, new Map([[split.id, keys.slice(0, 1)]]), settings);
    expect(itemOf(some, id).links![0]).toMatchObject({ seats: keys.slice(0, 1) });
    const all = withSeats(some, id, new Map([[split.id, keys]]), settings);
    expect(itemOf(all, id).links![0]).not.toHaveProperty('seats');
  });
  it('a place made for a service is named, linked and inside the plan', () => {
    const newId = ids();
    const made = addPlace(newCampPlan([], newId), split, makeCampItem(newId))!;
    const place = itemOf(made.plan, made.id);
    expect(place).toMatchObject({ k: 'place', label: split.name, links: [{ t: 'svc', id: split.id }] });
    expect(place.x).toBeGreaterThan(0);
    expect(place.x + place.w).toBeLessThan(CAMP_SIZE.w);
  });
});

describe('the day and the code', () => {
  it('before the change hour the duty day is yesterday', () => {
    expect(campDayNow('2027-01-01', 8 * 60 + 59, '09:00')).toBe('2026-12-31');
    expect(campDayNow('2027-01-01', 9 * 60, '09:00')).toBe('2027-01-01');
  });
  it('says what is missing', () => {
    expect(codeProblem({ next: '12345', again: '12345' })).not.toBe('');
    expect(codeProblem({ next: '123456', again: '123457' })).toBe('Οι δύο κωδικοί δεν είναι ίδιοι.');
    expect(codeProblem({ next: '123456', again: '123456' })).toBe('');
    expect(codeProblem({ old: '', next: '123456', again: '123456' })).not.toBe('');
  });
});
