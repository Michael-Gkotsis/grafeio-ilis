// The mixed pages with closed functions («Ρυθμίσεις › Λειτουργίες», step 2): Δύναμη, the status pages, Λήξεις,
// Σημειώσεις and the menu counts leave no name of a closed side and no word of a closed function.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { StrengthScreen } from '../src/renderer/pages/strength';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { EndsScreen } from '../src/renderer/pages/ends';
import { NotesScreen } from '../src/renderer/pages/notes';
import { useShellInfo } from '../src/renderer/app/useShellInfo';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { screenShown, setupHide, tabShown } from '../src/renderer/shared/lib/functions';
import { openNotes } from '../src/renderer/shared/lib/openSide';
import { addDays } from '../src/shared/dates';
import type { AppState, Status } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const one = (...ids: string[]) => [HIDE_V2, ...ids];

/** The snapshot unit with a record of every kind for soldiers and cadre, an exit, notes and ends. */
function richState(base: AppState): AppState {
  const day = (n: number) => addDays(H.TODAY, n);
  const st = (id: string, pid: number, type: string, from: number, to: number) =>
    ({ id, pid, type, from: day(from), to: day(to) }) as Status;
  const soldiers = ['EY', 'EO', 'NOS', 'PUN', 'LEAVE', 'HON', 'SICK', 'OUT', 'DN', 'APS', 'STEP', 'AGN'];
  const cadre = ['ey', 'nos', 'tim', 'ka', 'os', 'kin'];
  return {
    ...base,
    // no surname of the cadre may hold the surname of a soldier, or the search for names would hit it
    cadreList: base.cadreList.map((c, i) => ({ ...c, last: 'ΖΩΓΡΑΦΟΣ' + i })),
    statuses: soldiers.map((t, i) => st('s' + i, i + 1, t, -1, 2)),
    cadreAbs: cadre.map((kind, i) => ({ id: 'c' + i, cid: base.cadreList[i].id, kind, from: day(-1), to: day(2) })),
  };
}

let world: H.World;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  const w = await H.makeWorld();
  const state = richState(w.state);
  world = { ...w, state, store: { ...w.store, state } };
});

const withHide = (hide: string[]): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, hide } };
  return { ...world, state, store: { ...world.store, state } };
};

type Params = Parameters<typeof H.renderIn>[2];
type Page = { name: string; view: string; tab?: string; comp: ComponentType; params: Params };
const page = (view: string, comp: ComponentType<never>, params: Params = {}, tab?: string): Page => ({
  name: view + ' ' + JSON.stringify(params),
  view,
  tab,
  comp: comp as ComponentType,
  params,
});

const PAGES: Page[] = [
  ...[{}, { svWho: 'all' }, { svWho: 'cadre' }, { svWho: 'soldiers' }, { svCat: 'present' }, { svCat: 'away' }].map(
    (p) => page('strength', StrengthScreen, p),
  ),
  ...['med', 'pun', 'leave', 'req', 'kin'].flatMap((t) =>
    [{}, { stWho: 'all' }, { stWho: 'c' }].map((p) => page('records', StatusesPage, { stTab: t, ...p }, t)),
  ),
  page('ends', EndsScreen),
  page('notes', NotesScreen),
  page('notes', NotesScreen, { nfilter: 'sol' }),
];

/** The pages of a set-up that lead somewhere. */
const openPages = (hide: string[]) =>
  PAGES.filter((p) => screenShown({ hide }, p.view) && (!p.tab || tabShown({ hide }, p.view, p.tab)));

const render = (hide: string[], p: Page) => H.renderIn(withHide(hide), p.view, p.params, createElement(p.comp));

const CASES: [string, string[], ClosedWord[]][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'records', 'hd']],
  ['only Στρατιώτες closed', one('people'), ['people']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
];

describe('the mixed pages say nothing about a closed function', () => {
  it('everything open names soldiers, cadre and every word', () => {
    const all = openPages([])
      .map((p) => render([], p))
      .join('\n');
    for (const c of ['people', 'cadre', 'guard', 'hkai', 'records'] as ClosedWord[])
      expect(leaksOf(all, world.state, [c]).length).toBeGreaterThan(0);
  });
  it.each(CASES)('%s', (_name, hide, closed) => {
    const leaks = openPages(hide).flatMap((p) =>
      leaksOf(render(hide, p), world.state, closed).map((l) => p.name + ': ' + l),
    );
    expect(leaks).toEqual([]);
  });
  it('a route param of a closed side does not open it', () => {
    const c = setupHide('cadre');
    for (const svWho of ['soldiers', 'all']) {
      const html = render(c, page('strength', StrengthScreen, { svWho }));
      expect(textsOf(html)).toContain('Δύναμη στελεχών');
      expect(leaksOf(html, world.state, ['people'])).toEqual([]);
    }
    const p = setupHide('people');
    const html = render(p, page('records', StatusesPage, { stTab: 'leave', stWho: 'c' }, 'leave'));
    expect(leaksOf(html, world.state, ['cadre'])).toEqual([]);
  });
  it('«Αιτήσεις» needs the soldiers', () => {
    expect(tabShown({ hide: setupHide('cadre') }, 'records', 'req')).toBe(false);
    expect(tabShown({ hide: [] }, 'records', 'req')).toBe(true);
    expect(
      screenShown({ hide: one('records.med', 'records.pun', 'records.leave', 'records.kin', 'people') }, 'records'),
    ).toBe(false);
  });
});

describe('the menu counts follow the open side', () => {
  const counts = (hide: string[]) => {
    let out: ReturnType<typeof useShellInfo> | undefined;
    const Probe = () => {
      out = useShellInfo();
      return null;
    };
    H.renderIn(withHide(hide), 'home', {}, createElement(Probe));
    return out!;
  };
  it('with only the cadre the status rows count their records', () => {
    const all = counts([]).badges;
    const c = counts(setupHide('cadre')).badges;
    expect(c.kinds).toEqual({ med: 2, pun: 1, leave: 1, req: 0, kin: 2 });
    expect(all.kinds).not.toEqual(c.kinds);
    expect(c.guard ?? 0).toBe(0);
    expect(c.requests ?? 0).toBe(0);
  });
  it('a note about the closed side only is not counted', () => {
    const notes = openNotes({ ...world.state.settings, hide: setupHide('cadre') }, world.state.notes);
    expect(notes.length).toBeLessThan(world.state.notes.length);
    expect(openNotes(world.state.settings, world.state.notes)).toBe(world.state.notes);
  });
});
