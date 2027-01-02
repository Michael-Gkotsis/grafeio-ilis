// An invented camp for the tests of the camp paper: no real unit, place or person.
import type { CampItem, CampLink, CampPlan } from '../../src/core/camp/types';
import { emptyState, type AppState } from '../../src/core/model/state';

export const DAY = '2027-01-04';
export const NAMES = ['Αλφας', 'Βητας', 'Γαμμας', 'Δελτας', 'Εψιλον', 'Ζητας'];

const man = (id: number, last: string) => ({ id, rank: 'ΣΤΡ', last, first: 'Γεώργιος', active: true });

export const svc = (id: string, seats?: string[]): CampLink => ({ t: 'svc', id, name: id, ...(seats && { seats }) });

export const place = (id: string, links: CampLink[], x: Partial<CampItem> = {}): CampItem => ({
  id,
  k: 'place',
  x: 200,
  y: 200,
  w: 40,
  h: 40,
  label: 'Σκοπιά ' + id,
  links,
  ...x,
});

export const plan = (items: CampItem[], id = 'p1', name = 'Δοκιμή'): CampPlan => ({
  id,
  name,
  w: 2400,
  h: 1600,
  items,
});

export function state(): AppState {
  const s = emptyState();
  const cadreDuty = {
    groups: [{ id: 'g', name: 'Αξιωματικοί', services: [{ id: 'aydm', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ' }] }],
  };
  return {
    ...s,
    settings: { ...s.settings, cadreDuty: cadreDuty as never },
    people: NAMES.map((n, i) => man(i + 1, n)) as AppState['people'],
    cadreList: [{ id: 'c1', rank: 'Υπολοχαγός', hk: 'x', last: 'Ηταλος', first: 'Νίκος', active: true }],
    cadreDuties: [{ id: 'd1', date: DAY, svc: 'aydm', cid: 'c1' }],
    guards: { [DAY]: { th1: 1, th2: 2, th3: 3, mg1: 4, ly: 5 } },
  };
}

/** `n` places spread over the sketch, each with two seats of «th»; plus a yard, a building, a road and a fence. */
export const busyPlan = (n: number): CampPlan =>
  plan([
    { id: 'b', k: 'building', x: 900, y: 600, w: 400, h: 200, label: 'Διοικητήριο' },
    {
      id: 'r',
      k: 'road',
      x: 100,
      y: 900,
      w: 1500,
      h: 0,
      pts: [
        [0, 0],
        [1500, 0],
      ],
    },
    {
      id: 'f',
      k: 'fence',
      x: 50,
      y: 50,
      w: 2300,
      h: 1500,
      closed: true,
      pts: [
        [0, 0],
        [2300, 0],
        [2300, 1500],
        [0, 1500],
      ],
    },
    ...Array.from({ length: n }, (_, i) =>
      place(String(i + 1), [svc('th', ['th1', 'th2'])], { x: 150 + (i % 8) * 270, y: 150 + Math.floor(i / 8) * 260 }),
    ),
  ]);
