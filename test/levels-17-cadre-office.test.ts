// Office levels PR 1.7: the office of each cadre member in «Όλη η Μονάδα › Στελέχη».
// Purpose: `mergeCadre` sets `sub` = the office name; the «Στελέχη» list shows it as a column only in «Όλη η Μονάδα»;
//   `saveCadre` never stores `sub` (it is a merge-time field, @decision Michael 10/12).
// Does NOT: test the other merged lists (test/levels-core.test.ts) or the scope switch (test/levels-scope.test.ts).
// Owner layer: test. Covering: src/core/org/merge.ts, src/renderer/pages/cadre/{model/view.ts,ui/CadreRow.tsx,ui/CadreScreen.tsx}.
import { createElement } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates, type ChildOffice } from '../src/core/org';
import { GRID, gridAll } from '../src/renderer/pages/cadre/model/view';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { apply } from '../src/shared/commands';
import type { Cadre } from '../src/shared/domain';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import * as H from './support/screens-harness';

const office = (id: string, name: string): ChildOffice => ({ id, level: 'company', name });
const member = (id: string, last: string): Cadre => ({
  id,
  rank: 'ΛΧΙΑΣ',
  hk: 'Λοχίες',
  last,
  first: 'Α',
  active: true,
});
const stateWith = (c: Cadre): AppState => ({ ...emptyState(), cadreList: [c] });
const A = office('A', '1ος Λόχος');
const B = office('B', '2ος Λόχος');
const merged = () =>
  mergeStates(
    [
      { office: A, state: stateWith(member('c1', 'ΑΛΦΑΔΗΣ')) },
      { office: B, state: stateWith(member('c1', 'ΒΗΤΑΔΗΣ')) },
    ],
    DEFAULT_SETTINGS,
  );

describe('mergeCadre: the office name', () => {
  it('every merged member carries the name of his office; the id keeps the office prefix', () => {
    expect(merged().cadreList.map((c) => [c.id, c.last, c.sub])).toEqual([
      ['A:c1', 'ΑΛΦΑΔΗΣ', '1ος Λόχος'],
      ['B:c1', 'ΒΗΤΑΔΗΣ', '2ος Λόχος'],
    ]);
  });
  it('saveCadre never stores `sub`, also when the input carries it', () => {
    const ctx = { today: '2026-12-10', newId: () => 'n1' };
    const sent = { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΓΑΜΜΑΣ', first: 'Β', sub: '1ος Λόχος' };
    const added = apply(emptyState(), { t: 'saveCadre', cadre: sent }, ctx).state;
    expect(added.cadreList).toHaveLength(1);
    expect(added.cadreList[0]).not.toHaveProperty('sub');
    const edited = apply(added, { t: 'saveCadre', cadre: { ...added.cadreList[0], sub: '2ος Λόχος' } }, ctx).state;
    expect(edited.cadreList[0]).not.toHaveProperty('sub');
  });
});

describe('«Στελέχη» list: the column «Λόχος/Ίλη»', () => {
  let bw: BehaviourWorld;
  beforeAll(async () => {
    bw = await loadWorld();
  });
  const scope = (all: ScopeValue['all']): ScopeValue => ({
    office: null,
    all,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  });
  const render = (all: ScopeValue['all']) => {
    const world = withState(bw.world, { ...bw.world.state, cadreList: merged().cadreList });
    const screen = createElement(ScopeCtx.Provider, { value: scope(all) }, createElement(CadreScreen));
    return H.renderIn(world, 'cadre', {}, screen);
  };

  it('«Όλη η Μονάδα»: the office of each member, in its own column instead of the empty button column', () => {
    const html = render([A, B]);
    expect(html).toMatch(/<span>\s*Λόχος\s*<\/span>/);
    expect(html).toContain('1ος Λόχος');
    expect(html).toContain('2ος Λόχος');
    expect(html).not.toContain('Δήλωσε κατάσταση');
  });
  it('own office: no office column', () => {
    const html = render(null);
    expect(html).not.toMatch(/<span>\s*Λόχος\s*<\/span>/);
    expect(html).not.toContain('1ος Λόχος');
    expect(html).toContain('Δήλωσε κατάσταση');
  });
  it('the grid keeps the column count of `GRID` (the narrow rule of legacy.css lays it out) and is no wider', () => {
    const tracks = gridAll(0).split(' ');
    expect(tracks).toHaveLength(GRID.split(' ').length + 1); // + «Απαλλ.»
    expect(gridAll(0)).not.toContain('172px');
    expect(gridAll(2).split(' ')).toHaveLength(tracks.length + 2);
  });
});
