// PR 2.29 (M-24): the screens with 0 rooms and with own room names (server-rendered, nothing is clicked).
// Fake names only. Rooms as they are today are covered by the screen snapshots (test/screens-*.test.ts).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { OutsScreen } from '../src/renderer/screens/guard';
import { PeopleScreen } from '../src/renderer/screens/people';
import { TemplatesScreen } from '../src/renderer/screens/settings';
import { WhoDoes } from '../src/renderer/screens/whodoes';
import type { RoomSettings } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

/** The same world with other room settings (the store and the boot state follow). */
const roomsWorld = (rooms: RoomSettings): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, rooms } };
  return { state, boot: { ...world.boot, state }, store: { ...world.store, state } };
};
const show = (w: H.World, view: string, comp: unknown, params: Record<string, unknown> = {}) =>
  H.renderIn(w, view, params, createElement(comp as ComponentType<object>, {}));

describe('0 rooms: nothing asks for a room', () => {
  const zero = () => roomsWorld({ n: 0, per: 4 });
  it('Στρατιώτες has no room filter', () => {
    expect(show(world, 'people', PeopleScreen)).toContain('aria-label="Θάλαμος"');
    expect(show(zero(), 'people', PeopleScreen)).not.toContain('aria-label="Θάλαμος"');
  });
  it('Εξοδούχοι has no room chips', () => {
    expect(show(world, 'outs', OutsScreen)).toContain('outs__rooms');
    expect(show(zero(), 'outs', OutsScreen)).not.toContain('outs__rooms');
  });
  it('«Ποιος κάνει τι» has no room choice', () => {
    expect(show(world, 'guard', WhoDoes)).toContain('aria-label="Θάλαμος"');
    expect(show(zero(), 'guard', WhoDoes)).not.toContain('aria-label="Θάλαμος"');
  });
  it('the card says 0 rooms, has no name table and no weekend rooms; it names the men of the rooms that are gone', () => {
    const html = show(zero(), 'templates', TemplatesScreen, { tab: 'rooms' });
    expect(html).toContain('Η μονάδα δεν έχει θαλάμους (0)');
    expect(html).not.toContain('Ονόματα θαλάμων');
    expect(html).not.toContain('Θάλαμοι εξόδου το Σαββατοκύριακο');
    expect(html).toMatch(/\d+ άτομα σε θάλαμο που δεν υπάρχει/);
    expect(html).toMatch(/Βάλ(&#x27;|') τους σε θάλαμο…/);
  });
});

describe('own room names', () => {
  const named = () => roomsWorld({ n: 8, per: 4, names: ['Θάλαμος α', 'Κτίριο Β'] });
  it('the filter and the card show the names; rooms with no name keep «Θ3»', () => {
    const people = show(named(), 'people', PeopleScreen);
    // the platoon button says the rooms of the platoon: the names, and the number of a room with no name
    expect(people).toContain('data-tip="Θάλαμοι Θάλαμος α, Κτίριο Β, 3, 4"');
    const card = show(named(), 'templates', TemplatesScreen, { tab: 'rooms' });
    expect(card).toContain('value="Θάλαμος α"');
    expect(card).toContain('placeholder="Θ3"');
  });
});
