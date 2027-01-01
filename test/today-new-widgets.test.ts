// The widgets «Υπηρεσίες σήμερα» and «Σημειώσεις» of «Σήμερα»: the lists (pure) and the cards in each size.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { textsOf } from './support/leak';
import type { AppState } from '../src/shared/domain';
import type { TodayPage, WidgetSize } from '../src/core/model/todayPage';
import type { PoolOffice } from '../src/core/org';
import { postsOn } from '../src/core/duty/posts';
import { dutiesToday } from '../src/renderer/pages/today/model/dutiesToday';
import { notesToday } from '../src/renderer/pages/today/model/notesToday';
import { TodayScreen } from '../src/renderer/screens/today';
import { WIDGETS } from '../src/renderer/shared/lib/todayWidgets';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const KEPT = { guard: true, cadre: true };
let world: H.World;
let day: string;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  world = await H.makeWorld();
  day = world.store.today;
});

const withState = (over: Partial<AppState>): AppState => ({ ...world.state, ...over });
const hidden = (...ids: string[]): AppState =>
  withState({ settings: { ...world.state.settings, hide: ['@2', ...ids] } });
/** Today with the first seat held by the first soldier and the others empty. */
const oneSeat = (pid?: number): AppState => {
  const first = postsOn(world.state.settings, day)[0];
  const held = pid ?? world.state.people.find((p) => p.active)!.id;
  return withState({ guards: { ...world.state.guards, [day]: { [first.k]: held } }, cadreDuties: [] });
};

describe('the duties of today', () => {
  it('has one row for each seat, in the order of the services, with the seat code and the hours', () => {
    const s = oneSeat();
    const posts = postsOn(s.settings, day);
    const { rows, empty } = dutiesToday(s, day, KEPT);
    const seats = rows.filter((r) => !r.cadre && !r.key.startsWith('c'));
    expect(seats.map((r) => r.key)).toEqual(posts.map((p) => p.k));
    expect(seats[0].code).toBe(posts[0].code || posts[0].label);
    expect(seats[0].empty).toBe(false);
    expect(seats[0].person?.id).toBe(s.guards[day][posts[0].k]);
    expect(seats[1].empty).toBe(true);
    expect(empty).toBe(rows.filter((r) => r.empty).length);
    expect(empty).toBeGreaterThan(0);
  });

  it('names a soldier of an office below, without his card', () => {
    const pid = 1_000_007;
    const man = { ...world.state.people[0], id: pid, last: 'ΔΟΚΙΜΙΟΣ', first: 'ΗΛΙΑΣ' };
    const pool = { id: 'o1', name: '1ος Λόχος', index: 0, at: day, people: [man] } as unknown as PoolOffice;
    const s = oneSeat(pid);
    const row = dutiesToday(s, day, KEPT, [pool]).rows[0];
    expect(row.name).toContain('ΔΟΚΙΜΙΟΣ');
    expect(row.card).toBe(false);
    expect(row.office).toBe('1ος Λόχος');
    expect(dutiesToday(s, day, KEPT).rows[0].name).toBe('?');
  });

  it('adds the seats of the office above after its own', () => {
    const p = world.state.people.find((x) => x.active)!;
    const s = {
      ...oneSeat(),
      dutyLog: { [day]: [{ pid: p.id, kind: 'th' as const, x: 'up', l: 'Πύλη · Μονάδα', h: '14:00-16:00' }] },
    };
    const { rows } = dutiesToday(s, day, KEPT);
    const above = rows.find((r) => r.key === 'above0')!;
    expect(above.note).toBe('Πύλη · Μονάδα · 14:00-16:00');
    expect(above.person?.id).toBe(p.id);
    expect(rows.indexOf(above)).toBe(postsOn(s.settings, day).length);
  });

  const services = () => ({
    groups: [
      {
        id: 'g',
        name: 'Ομάδα',
        services: [{ id: 'v1', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' }],
      },
    ],
    limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
    rest: 1,
    carry: true,
    fairHol: true,
  });
  const cadre = (duties: boolean): AppState => {
    const m = world.state.cadreList[0];
    return {
      ...oneSeat(),
      settings: { ...world.state.settings, cadreDuty: services() },
      cadreDuties: duties ? [{ id: 'd1', date: day, svc: 'v1', cid: m.id }] : [],
    };
  };

  it('lists the cadre services of today after the seats, an empty one as empty', () => {
    const held = dutiesToday(cadre(true), day, KEPT).rows.at(-1)!;
    expect([held.code, held.cadre?.id]).toEqual(['ΑΥΔΜ', world.state.cadreList[0].id]);
    const gap = dutiesToday(cadre(false), day, KEPT).rows.at(-1)!;
    expect([gap.code, gap.empty]).toEqual(['ΑΥΔΜ', true]);
    expect(dutiesToday(cadre(false), day, { guard: true, cadre: false }).rows.at(-1)!.code).not.toBe('ΑΥΔΜ');
  });

  it('follows the closed functions', () => {
    const s = cadre(true);
    const close = (id: string) => ({ ...s, settings: { ...s.settings, hide: ['@2', id] } });
    expect(dutiesToday(close('people'), day, KEPT).rows.map((r) => r.code)).toEqual(['ΑΥΔΜ']);
    expect(dutiesToday(close('cadre'), day, KEPT).rows.some((r) => r.cadre)).toBe(false);
  });

  it('asks no seat of an office above others that never filled one', () => {
    expect(dutiesToday(oneSeat(), day, { guard: false, cadre: false }).rows).toEqual([]);
  });
});

describe('the open notes', () => {
  const note = (id: string, over: object) => ({ id, text: 'σημείωση ' + id, at: '2020-01-01', ...over });
  const s = () =>
    withState({
      notes: [
        note('plain', {}),
        note('done', { done: day }),
        note('soon', { rem: '2099-01-01', remAt: '09:30' }),
        note('late', { rem: '2000-01-01' }),
        note('today', { rem: day, pids: [world.state.people[0].id] }),
      ],
    });

  it('come late first, then by reminder, then the rest; a done one is not there', () => {
    const rows = notesToday(s(), day);
    expect(rows.map((r) => r.id)).toEqual(['late', 'today', 'soon', 'plain']);
    expect(rows.map((r) => r.late)).toEqual([true, false, false, false]);
    expect(rows[2].rem).toContain('09:30');
    expect(rows[1].who).toContain(world.state.people[0].last);
    expect(rows[3]).toMatchObject({ rem: '', who: '' });
  });

  it('leave out a note only about a closed side', () => {
    const state = { ...s(), settings: hidden('people').settings };
    expect(notesToday(state, day).map((r) => r.id)).toEqual(['late', 'soon', 'plain']);
  });
});

describe('drawn', () => {
  const draw = (id: string, size: WidgetSize, state: AppState = oneSeat()) => {
    const todayPage: TodayPage = { w: [{ id, size }] };
    const s = { ...state, settings: { ...state.settings, todayPage } };
    const w = { ...world, state: s, store: { ...world.store, state: s } };
    return H.renderIn(w, 'home', {}, createElement(TodayScreen as ComponentType));
  };

  it('is in the list with three sizes', () => {
    for (const id of ['duties', 'notes']) expect(WIDGETS.find((w) => w.id === id)?.sizes).toEqual(['s', 'm', 'l']);
  });

  it('draws the duties in m and l, with «κενή» and the button', () => {
    for (const size of ['m', 'l'] as const) {
      const html = draw('duties', size);
      expect(html).toContain('twd twd--' + size);
      expect(html).toContain('twd__empty');
      const text = textsOf(html);
      expect(text).toContain('Υπηρεσίες σήμερα');
      expect(text).toContain('κενή');
    }
  });

  it('draws the number of empty seats in s', () => {
    const s = oneSeat();
    const html = draw('duties', 's', s);
    expect(textsOf(html)).toContain('Κενές σήμερα');
    expect(html.replace(/\s+/g, '')).toContain('class="tw__n">' + dutiesToday(s, day, KEPT).empty + '<');
  });

  it('says one sentence with no services', () => {
    const s = oneSeat();
    const none = { ...s, settings: { ...s.settings, blocks: [], phase: 'sven' as const, cadreDuty: undefined } };
    expect(textsOf(draw('duties', 'm', none))).toContain('Δεν υπάρχουν υπηρεσίες σήμερα.');
  });

  it('draws the notes, the late one marked', () => {
    const s = withState({ notes: [{ id: 'n', text: 'Κλειδιά αποθήκης', at: day, rem: '2000-01-01' }] });
    const html = draw('notes', 'm', s);
    expect(html).toContain('twn__late');
    expect(textsOf(html)).toContain('Κλειδιά αποθήκης');
    expect(draw('notes', 's', s).replace(/\s+/g, '')).toContain('class="tw__n">1<');
  });

  it('leaves out a widget of a closed screen', () => {
    expect(draw('notes', 'm', hidden('notes'))).not.toContain('twn');
    expect(draw('duties', 'm', hidden('guard', 'cadre'))).not.toContain('twd');
  });
});
