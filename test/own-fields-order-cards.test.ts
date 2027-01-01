// The own fields on the tabs of the two cards: each field shows in its tab; the cadre card has no «Διοικητικά».
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { textsOf } from './support/leak';
import { PersonSheet } from '../src/renderer/widgets/person-sheet';
import { CadreSheet } from '../src/renderer/widgets/cadre-sheet';
import type { OwnField } from '../src/core/model/ownField';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const fld = (id: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name: 'Δοκιμή-' + id,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...o,
});
const OWN = [fld('info'), fld('admin', { tab: 'admin' }), fld('pers', { tab: 'pers' })];

let world: H.World;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  const w = await H.makeWorld();
  const state = { ...w.state, ownFields: OWN };
  world = { ...w, state, store: { ...w.store, state } };
});
let session: Session | null = null;
afterEach(() => session?.stop());

/** The own fields named on a card after the tab is pressed, in order. */
function onTab(card: unknown, props: object, tab: string | null): string[] {
  session?.stop();
  session = startSession(() => H.renderIn(world, 'people', {}, createElement(card as never, props)));
  let html = session.render();
  if (tab) {
    session.press(new RegExp('^' + tab), { index: 0 });
    html = session.render();
  }
  return [...textsOf(html).matchAll(/Δοκιμή-(\w+)/g)].map((m) => m[1]);
}

describe('the cards', () => {
  const noop = () => {};
  it('soldier: one field in each tab', () => {
    const props = { pid: world.state.people.find((p) => p.active)!.id, onMove: noop, onClose: noop };
    expect(onTab(PersonSheet, props, null)).toEqual(['info']);
    expect(onTab(PersonSheet, props, 'Διοικητικά')).toEqual(['admin']);
    expect(onTab(PersonSheet, props, 'Προσωπικά')).toEqual(['pers']);
  });
  it('cadre: the «Διοικητικά» field is in «Στοιχεία»', () => {
    const props = { cid: world.state.cadreList[0].id, onMove: noop, onClose: noop };
    expect(onTab(CadreSheet, props, 'Στοιχεία')).toEqual(['info', 'admin']);
    expect(onTab(CadreSheet, props, 'Προσωπικά')).toEqual(['pers']);
  });
});
