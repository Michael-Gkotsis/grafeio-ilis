// PR 2.10: Εξοδούχοι always open on today, also after the change hour (Michael 9/12, P-239 d).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { OutsScreen } from '../src/renderer/screens/guard';
import { clockChanged } from '../src/renderer/clock';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

describe('Εξοδούχοι open day', () => {
  it('opens on today after the change hour and has no «Δείχνει αύριο» line', () => {
    vi.setSystemTime(new Date('2026-11-09T21:00:00.000Z')); // 23:00 Athens, after any change hour
    H.primeGlobals(world.state);
    clockChanged();
    const html = H.renderIn(world, 'outs', {}, createElement(OutsScreen as ComponentType<object>));
    expect(html).toContain('value="09/11/2026"');
    expect(html).not.toContain('Δείχνει αύριο');
    vi.setSystemTime(new Date(H.FROZEN_NOW));
  });
});
