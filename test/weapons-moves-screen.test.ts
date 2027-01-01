// New look of «Κινήσεις», step 2: the bands with «Είσοδος όλων», the dark bar of the ticked moves and the reason filter
// that a route can still bring.
import { createElement } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import type { AppState } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
let state: AppState;
let session: Session | null = null;
beforeAll(async () => {
  bw = await loadWorld();
  const base = bw.world.state;
  const men = base.people.filter((p) => p.active && p.weapon).slice(0, 3);
  state = {
    ...base,
    guards: {},
    weaponLog: men.map((p, i) => ({
      id: 'm' + i,
      pid: p.id,
      weapon: String(p.weapon),
      reason: i < 2 ? 'ΒΟΛΗ' : 'ΕΚΠ',
      outDay: H.TODAY,
      outTime: '08:00',
      note: 'πεδίο',
    })),
  };
});
afterEach(() => {
  session?.stop();
  session = null;
});

function open(params: Record<string, unknown> = {}) {
  const world = withState(bw.world, state);
  session = startSession(() =>
    H.renderIn(world, 'weapons', { wtab: 'moves', ...params }, createElement(WeaponsScreen)),
  );
  return { s: session, html: session.render() };
}

describe('«Εκτός τώρα»', () => {
  it('one band per reason with its own «Είσοδος όλων», and no reason chips', () => {
    const { html } = open();
    expect(html).toContain('Εκτός τώρα 3');
    expect(html).toContain('2 όπλα από 08:00');
    expect(html).toContain('Είσοδος όλων (2)…');
    expect(html).toContain('Είσοδος όλων (1)…');
    expect(html.match(/data-moves-in=""/g)).toHaveLength(1);
    expect(html).not.toContain('ui-chip');
  });
  it('a reason from the route still filters, with a way to clear it', () => {
    const { html } = open({ wmreason: 'ΕΚΠ' });
    expect(html).toContain('Καθάρισε το φίλτρο');
    expect(html).not.toContain('2 όπλα από 08:00');
    expect(html).toContain('1 όπλο από 08:00');
  });
  it('a ticked move turns the bar dark with the group actions', () => {
    const { s } = open();
    const box = s
      .elements()
      .find(
        (r) =>
          r.type === 'input' &&
          String(r.props['aria-label']).startsWith('Επιλογή ') &&
          r.props['aria-label'] !== 'Επιλογή όλων',
      )!;
    (box.props.onChange as (e: unknown) => void)({ nativeEvent: {} });
    const html = s.render();
    expect(html).toContain('wdock--ticked');
    expect(html).toContain('1 κίνηση');
    expect(html).toContain('Είσοδος (1)…');
    expect(html).toContain('Διόρθωση λόγου/ώρας (1)…');
    expect(html).toContain('Καθάρισε');
  });
});
