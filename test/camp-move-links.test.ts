// The links and the names of a drawing of the camp that comes from another office.
//
// Covering for: src/core/camp/moveLinks.ts. All names are invented.
import { describe, expect, it } from 'vitest';
import { joinPlans, matchLinks, withLinks, type HereService } from '../src/core/camp/moveLinks';
import { CAMP_LIMITS } from '../src/core/camp/readCamp';
import type { CampItem, CampLink, CampPlan } from '../src/core/camp/types';

const place = (id: string, ...links: CampLink[]): CampItem => ({
  id,
  k: 'place',
  x: 0,
  y: 0,
  w: 40,
  h: 40,
  ...(links.length && { links }),
});
const plan = (id: string, items: CampItem[], name = 'Αυλή'): CampPlan => ({ id, name, w: 1000, h: 800, items });
const svc = (id: string, name: string, seats?: string[]): CampLink => ({ t: 'svc', id, name, ...(seats && { seats }) });
const here = (id: string, name: string, seats?: string[]): HereService => ({ t: 'svc', id, name, seats });
const linksAfter = (plans: CampPlan[], services: HereService[], answers: [string, HereService | null][] = []) => {
  const auto = matchLinks(plans, services).map((m) => [m.key, m.here] as [string, HereService | null]);
  return withLinks(plans, new Map([...auto, ...answers]))[0]!.items.map((i) => i.links);
};

describe('matchLinks', () => {
  it('lists every linked service once and matches by name, never by id alone', () => {
    const plans = [
      plan('p1', [place('a', svc('b1', 'Πύλη')), place('b', svc('b2', 'Περίπολος'))]),
      plan('p2', [place('c', svc('b1', 'Πύλη'), { t: 'cadre', id: 'c1', name: 'Πύλη' }), place('d')]),
    ];
    const found = matchLinks(plans, [here('b7', 'ΠΥΛΗ'), here('b2', 'Σκοπιά')]);
    expect(found.map((m) => [m.t, m.name, m.here?.id ?? null])).toEqual([
      ['svc', 'Πύλη', 'b7'],
      ['svc', 'Περίπολος', null],
      ['cadre', 'Πύλη', null],
    ]);
  });

  it('takes the same id when two services here have the name', () => {
    const found = matchLinks([plan('p', [place('a', svc('b2', 'Πύλη'))])], [here('b1', 'Πύλη'), here('b2', 'πύλη')]);
    expect(found[0]!.here?.id).toBe('b2');
  });
});

describe('withLinks', () => {
  const plans = [plan('p', [place('a', svc('b1', 'Πύλη', ['b1:1']))])];

  it('keeps the seats only with the same id and name and when the service here has them', () => {
    expect(linksAfter(plans, [here('b1', 'Πύλη', ['b1:1', 'b1:2'])])).toEqual([[svc('b1', 'Πύλη', ['b1:1'])]]);
    expect(linksAfter(plans, [here('b1', 'Πύλη', ['b1:2'])])).toEqual([[svc('b1', 'Πύλη')]]);
    expect(linksAfter(plans, [here('b9', 'Πύλη', ['b1:1'])])).toEqual([[svc('b9', 'Πύλη')]]);
    expect(matchLinks(plans, [here('b9', 'Πύλη', ['b1:1'])])[0]).toMatchObject({ partial: true, keeps: false });
    expect(matchLinks(plans, [here('b1', 'Πύλη', ['b1:1'])])[0]).toMatchObject({ partial: true, keeps: true });
  });

  it('leaves the place with no link for no answer, and drops a link type it does not know', () => {
    const odd = [plan('p', [place('a', svc('b1', 'Πύλη'), { t: 'new', id: 'x' } as unknown as CampLink)])];
    expect(linksAfter(odd, [])).toEqual([undefined]);
    const [item] = withLinks(odd, new Map())[0]!.items;
    expect(item).toEqual(place('a'));
  });

  it('makes one link of two that now mean the same service', () => {
    const two = [plan('p', [place('a', svc('b1', 'Πύλη', ['b1:1']), svc('b2', 'Σκοπιά'))])];
    const found = matchLinks(two, []);
    const target = here('b5', 'Πύλη Α');
    const answers = new Map(found.map((m) => [m.key, target]));
    expect(withLinks(two, answers)[0]!.items[0]!.links).toEqual([svc('b5', 'Πύλη Α')]);
  });
});

describe('joinPlans', () => {
  let n = 0;
  const newId = () => 'n' + ++n;

  it('adds the sketches of the file with new ids and free names', () => {
    const mine = [plan('p1', [place('a')], 'Αυλή'), plan('p2', [], 'Αυλή (2)')];
    const all = joinPlans(mine, [plan('p1', [place('a')], 'Αυλή')], newId)!;
    expect(all.map((p) => p.name)).toEqual(['Αυλή', 'Αυλή (2)', 'Αυλή (3)']);
    expect(all.slice(0, 2)).toEqual(mine);
    expect(all[2]!.id).not.toBe('p1');
    expect(all[2]!.items[0]!.id).not.toBe('a');
  });

  it('keeps a long name inside the limit and refuses more plans than the limit', () => {
    const long = 'α'.repeat(CAMP_LIMITS.name);
    const name = joinPlans([plan('p1', [], long)], [plan('p2', [], long)], newId)![1]!.name;
    expect([name.length, name.endsWith(' (2)')]).toEqual([CAMP_LIMITS.name, true]);
    const many = Array.from({ length: CAMP_LIMITS.plans }, (_, i) => plan('p' + i, []));
    expect(joinPlans(many, [plan('x', [])], newId)).toBeNull();
  });
});
