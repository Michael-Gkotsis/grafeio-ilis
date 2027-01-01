// «Δικά μου πεδία» on screen: the select and the own columns of the two lists and the month calendars.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import type { OwnField } from '../src/core/model/ownField';
import { CadreScreen } from '../src/renderer/screens/cadre';
import { PeopleScreen } from '../src/renderer/screens/people';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
let withFields: H.World;
const fields = (pid: number, cid: string): OwnField[] => [
  {
    id: 'f1',
    desk: 'main',
    name: 'Επάγγελμα 2ης θητείας',
    kind: 'text',
    who: 'pc',
    vals: { ['p:' + pid]: 'Ηλεκτρολόγος', ['c:' + cid]: 'Υδραυλικός' },
  },
];

beforeAll(async () => {
  H.freezeClock();
  H.quietKnownWarnings();
  H.installBrowserStubs();
  world = await H.makeWorld();
  const pid = world.state.people.find((p) => p.active)!.id;
  const cid = world.state.cadreList.find((c) => c.active)!.id;
  const state = { ...world.state, ownFields: fields(pid, cid) };
  withFields = { ...world, state, store: { ...world.store, state } };
});

const draw = (
  w: H.World,
  view: string,
  comp: ComponentType<never>,
  params: Record<string, unknown> = {},
  prefs: Record<string, unknown> = {},
) => H.renderIn(w, view, params, createElement(comp as ComponentType<object>), prefs);

describe('the list of the soldiers', () => {
  it('has the select only with a value, and no column until one is chosen', () => {
    expect(draw(world, 'people', PeopleScreen as never)).not.toContain('Δικά μου πεδία');
    const html = draw(withFields, 'people', PeopleScreen as never);
    expect(html).toContain('aria-label="Δικά μου πεδία"');
    expect(html).not.toContain('Ηλεκτρολόγος</span>');
  });

  it('shows a chosen column with its heading and cells, and the words of the filter', () => {
    const html = draw(
      withFields,
      'people',
      PeopleScreen as never,
      { filter: 'own:f1:has' },
      { ownCols: { p: ['f1'] } },
    );
    expect(html).toContain('data-tip="Επάγγελμα 2ης θητείας"');
    expect(html).toContain('data-tip="Ηλεκτρολόγος"');
    expect(html).toContain('Επάγγελμα 2ης θητείας: Με τιμή');
    expect(html).toContain('1 από ');
  });
});

describe('the list of the στελέχη', () => {
  it('is as before with no column, and gets its own grid with one', () => {
    expect(draw(world, 'cadre', CadreScreen as never)).not.toContain('Δικά μου πεδία');
    const plain = draw(withFields, 'cadre', CadreScreen as never);
    expect(plain).toContain('class="cadre-tbl"');
    expect(plain).toContain('aria-label="Δικά μου πεδία"');
    const html = draw(withFields, 'cadre', CadreScreen as never, { filter: 'own:f1:has' }, { ownCols: { c: ['f1'] } });
    expect(html).toContain('class="cadre-own"');
    expect(html).toContain('data-tip="Υδραυλικός"');
    expect(html).toContain('1 από ');
  });
});

describe('the month calendars', () => {
  it('have the same select in their bar, with a chip while it filters', () => {
    const cal = draw(withFields, 'people', PeopleScreen as never, { ptab: 'cal', calown: 'own:f1:has' });
    expect(cal).toContain('Δικά μου πεδία');
    expect(cal).toContain('Επάγγελμα 2ης θητείας: Με τιμή');
    const plan = draw(withFields, 'cadre', CadreScreen as never, { cview: 'plan', cown: 'own:f1:has' });
    expect(plan).toContain('Επάγγελμα 2ης θητείας: Με τιμή');
    expect(draw(world, 'cadre', CadreScreen as never, { cview: 'plan' })).not.toContain('Δικά μου πεδία');
  });
});
