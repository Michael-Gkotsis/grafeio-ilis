// PA.1 (Michael 15/12): the five lists of the statuses are the last inner tab «Λίστες» of Ιατρικά, Ποινές, Άδειες and Κινήσεις.
//
// Purpose: each page shows the right list ids, Αιτήσεις has no such tab, the link routes open the tab, and Ρυθμίσεις › Λίστες
//   no longer offers the five ids and says where they went.
// Does NOT: press the rows of the editor (test/lists.test.ts and test/pf2-lists.test.ts do), or render the whole app.
// Covering: src/renderer/features/list-edit/, pages/statuses, widgets/{status-lists,moves-list}, pages/settings/ui/sections/ListsCard.tsx.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { ListsCard } from '../src/renderer/pages/settings';
import {
  INNER_PARAM,
  KIND_LISTS,
  MOVED_LISTS,
  SETTINGS_LISTS,
  kindOfList,
  listsRoute,
} from '../src/renderer/features/list-edit';
import { IDS, listHelp } from '../src/renderer/features/list-edit/model/listsView';
import type { ListId } from '../src/shared/ranks';
import * as H from './support/screens-harness';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

const page = (params: Record<string, unknown>) => H.renderIn(world, 'records', params, createElement(StatusesPage));
const settingsLists = () => H.renderIn(world, 'templates', { tab: 'lists' }, createElement(ListsCard));
/** The start of a help text: no character that HTML escapes. */
const start = (id: ListId) => listHelp()[id].slice(0, 28);
const TAB = /aria-pressed="(true|false)"[^>]*>\s*Λίστες\s*</; // the toggle button of the inner row; a page with no lists tab never draws it

describe('which list belongs to which page', () => {
  it('Ιατρικά = medKinds; Ποινές = punKinds; Άδειες = leaveKinds and cadreAbs; Κινήσεις = moveWhys', () => {
    expect(KIND_LISTS).toEqual({
      med: ['medKinds'],
      pun: ['punKinds'],
      leave: ['leaveKinds', 'cadreAbs'],
      kin: ['moveWhys'],
    });
    expect([...MOVED_LISTS].sort()).toEqual(['cadreAbs', 'leaveKinds', 'medKinds', 'moveWhys', 'punKinds']);
    expect(kindOfList('cadreAbs')).toBe('leave');
    expect(kindOfList('siUnarmed')).toBeUndefined();
  });
  it('Ρυθμίσεις keeps every other list, siUnarmed included, and none of the five', () => {
    for (const id of MOVED_LISTS) expect(SETTINGS_LISTS).not.toContain(id);
    expect(SETTINGS_LISTS).toHaveLength(IDS.length - 5);
    expect(SETTINGS_LISTS).toContain('siUnarmed');
    expect(SETTINGS_LISTS).toContain('soldierRanks');
  });
  it('the route of a tab sets stTab and the inner param of that page to «lists»', () => {
    expect(INNER_PARAM).toEqual({ med: 'recTab', pun: 'punTab', leave: 'leaveTab', kin: 'movePhase' });
    expect(listsRoute('pun')).toEqual({ view: 'records', params: { stTab: 'pun', punTab: 'lists' } });
    expect(listsRoute('leave', 'cadreAbs').params).toEqual({ stTab: 'leave', leaveTab: 'lists', list: 'cadreAbs' });
  });
});

describe('the pages', () => {
  it('Ιατρικά › Λίστες: the editor of medKinds, with no list choice', () => {
    const html = page({ stTab: 'med', recTab: 'lists' });
    expect(html).toContain(start('medKinds'));
    expect(html).not.toContain('aria-label="Ποια λίστα"');
    expect(html).not.toContain(start('soldierRanks'));
    expect(html).not.toContain('class="rec"'); // the list of records is not drawn under it
    expect(html).toMatch(TAB);
  });
  it('Ποινές › Λίστες: punKinds', () => {
    const html = page({ stTab: 'pun', punTab: 'lists' });
    expect(html).toContain(start('punKinds'));
    expect(html).not.toContain('aria-label="Ποια λίστα"');
  });
  it('Άδειες › Λίστες: leaveKinds first, with the choice of cadreAbs («Καταστάσεις στελεχών»)', () => {
    const html = page({ stTab: 'leave', leaveTab: 'lists' });
    expect(html).toContain(start('leaveKinds'));
    expect(html).toContain('aria-label="Ποια λίστα"');
    const other = page({ stTab: 'leave', leaveTab: 'lists', list: 'cadreAbs' });
    expect(other).toContain(start('cadreAbs'));
    expect(other).not.toContain(start('leaveKinds'));
  });
  it('Κινήσεις › Λίστες: moveWhys', () => {
    const html = page({ stTab: 'kin', movePhase: 'lists' });
    expect(html).toContain(start('moveWhys'));
    expect(html).not.toContain('aria-label="Ποια λίστα"');
  });
  it('every inner tab row ends with «Λίστες», except Αιτήσεις that has none', () => {
    for (const params of [{ stTab: 'med' }, { stTab: 'pun' }, { stTab: 'leave' }, { stTab: 'kin' }]) {
      expect(page(params), JSON.stringify(params)).toMatch(TAB);
    }
    expect(page({ stTab: 'req' })).not.toMatch(TAB);
  });
  it('the other tabs of a kind are as before (the list of records is drawn, not the editor)', () => {
    const html = page({ stTab: 'med' });
    expect(html).toContain('Ισχύουν τώρα (');
    expect(html).not.toContain(start('medKinds'));
  });
});

describe('Ρυθμίσεις › Λίστες', () => {
  it('offers the general lists and says where the five went, with a link to each page', () => {
    const html = settingsLists();
    expect(html).toContain(start('soldierRanks'));
    expect(html).toContain(
      'Ιατρικά, Είδη ποινής, Είδη άδειας, Καταστάσεις στελεχών και Λόγοι κίνησης είναι τώρα στη σελίδα κάθε κατάστασης › Λίστες.',
    );
    for (const l of ['Ιατρικά ›', 'Ποινές ›', 'Άδειες ›', 'Κινήσεις ›']) expect(html).toContain(l);
  });
  it('a link that still names a moved list opens the first general list, not an empty card', () => {
    const html = H.renderIn(world, 'templates', { tab: 'lists', list: 'medKinds' }, createElement(ListsCard));
    expect(html).not.toContain(start('medKinds'));
    expect(html).toContain(start('soldierRanks'));
  });
});
