// Who is at each place of the camp on one day (core/camp/day.ts). Invented men only.
import { describe, expect, it } from 'vitest';
import { atHour, campDay, cutNow, dayText, placeText, runningDay } from '../src/core/camp/day';
import type { CampItem, CampLink, CampPlan } from '../src/core/camp/types';
import { apply } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import type { AppState } from '../src/core/model/state';

const DAY = '2027-01-04';

const man = (id: number, last: string) => ({
  id,
  rank: 'ΣΤΡ',
  last,
  first: 'Γεώργιος',
  active: true,
});

const svc = (id: string, seats?: string[]): CampLink => ({ t: 'svc', id, name: id, ...(seats && { seats }) });

const place = (id: string, links: CampLink[], x: Partial<CampItem> = {}): CampItem => ({
  id,
  k: 'place',
  x: 0,
  y: 0,
  w: 40,
  h: 40,
  label: id,
  links,
  ...x,
});

const plan = (...items: CampItem[]): CampPlan => ({ id: 'p1', name: 'Δοκιμή', w: 2400, h: 1600, items });

function state(): AppState {
  const s = emptyState();
  const cadreDuty = {
    groups: [{ id: 'g', name: 'Αξιωματικοί', services: [{ id: 'aydm', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ' }] }],
  };
  return {
    ...s,
    settings: { ...s.settings, cadreDuty: cadreDuty as never },
    people: ['Αλφας', 'Βητας', 'Γαμμας', 'Δελτας', 'Εψιλον'].map((n, i) => man(i + 1, n)) as AppState['people'],
    cadreList: [{ id: 'c1', rank: 'Λγος', hk: 'x', last: 'Ζητας', first: 'Νίκος', active: true }],
    cadreDuties: [{ id: 'd1', date: DAY, svc: 'aydm', cid: 'c1' }],
    guards: { [DAY]: { th1: 1, th2: 2, ly: 3, mg1: 4 } },
  };
}

const rowsOf = (s: AppState, item: CampItem) => campDay(s, plan(item), DAY).places[0]!.rows;

describe('the rows of a place', () => {
  it('have one row for each seat, with the name or empty, and the hours', () => {
    const rows = rowsOf(state(), place('Πύλη', [svc('th')]));
    expect(rows.map((r) => [r.seat, r.label, r.short?.split(' ')[0] ?? null])).toEqual([
      ['th1', '1ος', 'Αλφας'],
      ['th2', '2ος', 'Βητας'],
      ['th3', '3ος', null],
      ['th4', '4ος', null],
    ]);
    // 22:00 to 00:00 ends at minute 1440 and the morning is after midnight
    expect(rows[0]!.spans).toEqual([
      { start: 840, end: 960 },
      { start: 1320, end: 1440 },
      { start: 1800, end: 1920 },
    ]);
  });
  it('take only the seats of the link, and show a seat of two links once', () => {
    const rows = rowsOf(state(), place('Πύλη', [svc('th', ['th2']), svc('th', ['th2', 'th3'])]));
    expect(rows.map((r) => r.seat)).toEqual(['th2', 'th3']);
  });
  it('count a seat of a new version as the seat of the first one', () => {
    const s = apply(
      state(),
      { t: 'blockVersion', phase: 'sven', id: 'th', from: DAY },
      { today: '2027-01-01', newId: () => 'thv2' },
    ).state;
    const rows = rowsOf(s, place('Πύλη', [svc('th', ['th2'])]));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.seat).not.toBe('th2');
    expect(rows[0]!.label).toBe('2ος');
  });
  it('give no rows for a closed, deleted or unknown service or link kind, and no links', () => {
    const s = state();
    const closed = {
      ...s,
      settings: { ...s.settings, blocks: s.settings.blocks.map((b) => (b.id === 'th' ? { ...b, hidden: true } : b)) },
    };
    expect(rowsOf(closed, place('a', [svc('th')]))).toEqual([]);
    expect(rowsOf(s, place('a', [svc('gone')]))).toEqual([]);
    expect(rowsOf(s, place('a', [{ t: 'zzz', id: 'th', name: 'th' } as never]))).toEqual([]);
    expect(rowsOf(s, place('a', []))).toEqual([]);
    expect(rowsOf(s, place('a', [{ t: 'cadre', id: 'gone', name: 'x' }]))).toEqual([]);
  });
  it('show the cadre duty with its man, and no row when nobody has it', () => {
    const link: CampLink = { t: 'cadre', id: 'aydm', name: 'ΑΥΔΜ' };
    const rows = rowsOf(state(), place('Γραφείο', [link]));
    expect(rows.map((r) => r.short?.split(' ')[0])).toEqual(['Ζητας']);
    expect(rowsOf({ ...state(), cadreDuties: [] }, place('Γραφείο', [link]))).toEqual([]);
  });
  it('keep the name of a deleted man', () => {
    const s = state();
    const gone = { ...s, people: s.people.filter((p) => p.id !== 1), gone: [s.people[0]!] };
    expect(rowsOf(gone, place('a', [svc('th', ['th1'])]))[0]!.short).toContain('Αλφας');
  });
});

describe('the counts', () => {
  const items = [place('a', [svc('th')]), place('b', [svc('th', ['th1'])])];
  it('count each seat once and list the empty ones', () => {
    const d = campDay(state(), plan(...items), DAY);
    expect([d.filled, d.total]).toEqual([2, 4]);
    expect(d.empty.map((e) => [e.seat, e.place])).toEqual([
      ['th3', 'a'],
      ['th4', 'a'],
    ]);
  });
  it('list the services and cadre duties that no plan has a place for', () => {
    const s = state();
    const d = campDay(s, plan(...items), DAY);
    expect(d.noPlace.map((c) => c.id)).toEqual(['ly1', 'dy1', 'th2', 'mg', 'aydm']);
    const other: CampPlan = { ...plan(place('c', [svc('mg'), { t: 'cadre', id: 'aydm', name: '' }])), id: 'p2' };
    expect(campDay(s, plan(...items), DAY, [plan(...items), other]).noPlace.map((c) => c.id)).toEqual(['ly1', 'dy1', 'th2']);
    expect(d.cadre.map((c) => c.service)).toEqual(['ΑΥΔΜ']);
  });
});

describe('the hours strip', () => {
  const d = campDay(state(), plan(place('a', [svc('th')]), place('b', [svc('mg')])), DAY);
  it('is cut at every start and end, from the change hour', () => {
    expect(d.cuts.map((c) => c.start)).toEqual(Array.from({ length: 12 }, (_, i) => 840 + i * 120));
    expect(d.cuts.at(-1)!.end).toBe(2280);
  });
  it('is twelve pieces with no hours at all', () => {
    const none = campDay(state(), plan(place('b', [svc('mg')])), DAY);
    expect(none.cuts).toHaveLength(12);
    expect(none.cuts[0]).toEqual({ start: 840, end: 960 });
  });
  it('joins a piece under 30 minutes to its neighbour', () => {
    const s = state();
    const blocks = s.settings.blocks.map((b) =>
      b.id === 'th' ? { ...b, posts: b.posts.slice(0, 2).map((p, i) => ({ ...p, rot: i })) } : b,
    );
    const times = ['14:00-16:00', '16:15-18:00'];
    const own = apply(
      { ...s, settings: { ...s.settings, blocks } },
      { t: 'addBlock', phase: 'sven', name: 'Περίπολος', kind: 'other', armed: false, n: 1, hrs: times[1]! },
      { today: '2027-01-01', newId: () => 'per' },
    ).state;
    const cuts = campDay(own, plan(place('a', [svc('th', ['th1']), svc('per')])), DAY).cuts;
    expect(cuts.every((c) => c.end - c.start >= 30)).toBe(true);
    expect(cuts[0]).toEqual({ start: 840, end: 960 });
  });
  it('knows the running piece, also after midnight', () => {
    const at = (day: string, min: number) => cutNow(d.cuts, DAY, { day, min })?.start ?? null;
    expect(at(DAY, 13 * 60 + 30)).toBeNull();
    expect(at(DAY, 14 * 60)).toBe(840);
    expect(at(DAY, 23 * 60 + 50)).toBe(1320);
    expect(at('2027-01-05', 5 * 60)).toBe(1680);
    expect(at('2027-01-05', 14 * 60)).toBeNull();
    expect(runningDay('14:00', { day: '2027-01-05', min: 5 * 60 })).toBe(DAY);
    expect(runningDay('14:00', { day: DAY, min: 14 * 60 })).toBe(DAY);
  });
  it('says who stands at a place in a piece', () => {
    const [th, mg] = d.places;
    const say = (p: typeof th, start: number) => {
      const cut = d.cuts.find((c) => c.start === start)!;
      const { state: state_, rows } = atHour(p!, cut);
      return [state_, placeText(p!, rows, cut)];
    };
    expect(say(th, 840)[0]).toBe('on');
    expect(say(th, 840)[1]).toContain('Αλφας');
    expect(say(th, 1080)).toEqual(['empty', 'Κενή']);
    expect(say(mg, 840)[0]).toBe('empty');
    expect(dayText(th!)).toBe('2 από 4');
    const one = campDay(state(), plan(place('a', [svc('th', ['th1'])])), DAY);
    const cut = { start: 960, end: 1080 };
    expect(atHour(one.places[0]!, cut).state).toBe('off');
    expect(placeText(one.places[0]!, [], cut)).toBe('22:00–00:00');
    expect(atHour(campDay(state(), plan(place('x', [])), DAY).places[0]!, cut).state).toBe('none');
  });
  it('names the services of a place with many of them', () => {
    const many = campDay(state(), plan(place('a', [svc('ly'), { t: 'cadre', id: 'aydm', name: '' }])), DAY);
    const p = many.places[0]!;
    const held = { ...p, rows: p.rows.map((r) => ({ ...r, name: r.name ?? 'x', short: r.short ?? 'x' })) };
    expect(placeText(held, held.rows, many.cuts[0]!)).toBe('ΑΥΔΜ, Λ/Υ, Δ/Υ');
  });
});
