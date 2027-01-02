// Στρατιώτες: the tab «Λίστα (N)» and the filter «Όλοι N» count the same rows, also a man who has not arrived yet.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import * as H from './support/screens-harness';
import { PeopleScreen } from '../src/renderer/pages/people';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

describe('«Λίστα (N)»', () => {
  it('equals the filter «Όλοι» when a man arrives later', () => {
    const man = world.state.people.find((p) => p.active)!;
    man.inOn = '2099-01-01';
    const all = world.state.people.filter((p) => p.active).length;
    const markup = H.renderIn(world, 'people', {}, createElement(PeopleScreen));
    expect(markup).toContain('Λίστα (' + all + ')');
    expect(markup).toMatch(new RegExp('Όλοι\\s*<span class="cnt">\\s*' + all + '\\s*<'));
  });
});
