// «Στελέχη» › Υπηρεσίες στελεχών and «Ρυθμίσεις › Υπηρεσίες στελεχών» (Michael 17/11): the screens built on core/cadre/duty*.ts.
// The numbers and the rules are tested in cadre-duty-roster.test.ts; here: what the screens show.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { CadreDutyCard } from '../src/renderer/pages/settings/ui/sections/CadreDutyCard';
import { DutyPersonDialog } from '../src/renderer/features/cadre-edit';
import { MonthGrid, type GridRow } from '../src/renderer/shared/ui';
import { planDays } from '../src/shared/cadrePlan';
import type { CadreDutyCfg } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
let withGroups: H.World;
const CFG: Partial<CadreDutyCfg> = {
  groups: [
    {
      id: 'g1',
      name: 'ΑΥΔΜ',
      services: [{ id: 's1', name: 'Αξιωματικός ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: 'yp' }],
    },
  ],
};
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
  const cid = world.state.cadreList.find((c) => c.active)?.id as string;
  const state = {
    ...world.state,
    settings: { ...world.state.settings, cadreDuty: CFG },
    cadreDutyOf: { [cid]: { group: 'g1' } },
    cadreDuties: [{ id: 'd1', date: '2026-11-12', svc: 's1', cid }],
  };
  withGroups = { ...world, state, store: { ...world.store, state } };
});
const render = (
  w: H.World,
  view: string,
  params: Record<string, unknown>,
  comp: ComponentType<never>,
  props: object = {},
) => H.renderIn(w, view, params, createElement(comp as ComponentType<object>, props));
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');

describe('Στελέχη › Υπηρεσίες στελεχών (nav param cview=duty)', () => {
  it('without services it says so and links to the settings', () => {
    const out = flat(render(world, 'cadre', { cview: 'duty' }, CadreScreen));
    expect(out).toContain('data-cadre-duty');
    expect(out).toContain('Δεν έχουν οριστεί υπηρεσίες στελεχών');
    expect(out).toContain('Άνοιξε τις Ρυθμίσεις');
  });
  it('with a group: the band, the member row, the duty code, the tails and the side cards', () => {
    const out = flat(render(withGroups, 'cadre', { cview: 'duty' }, CadreScreen));
    expect(out).toContain('Υπηρεσίες στελεχών');
    expect(out).toContain('class="mg-band"');
    expect(out).toContain('Αξιωματικός ΑΥΔΜ (24ωρη, 1 τη μέρα');
    expect(out).toContain('mg-duty');
    expect(out).toContain('>ΑΥΔΜ<');
    expect(out).toContain('>Όριο<');
    expect(out).toContain('Όρια τον μήνα');
    expect(out).toContain('data-duty-check');
  });
  it('the service mode has a row per service', () => {
    const out = flat(render(withGroups, 'cadre', { cview: 'duty', cdm: 'svc' }, CadreScreen));
    expect(out).toContain('data-row="s1"');
    expect(out).toContain('>Κενά<');
  });
  it('the list view has the third tab', () => {
    expect(flat(render(world, 'cadre', {}, CadreScreen))).toContain('Υπηρεσίες στελεχών');
  });
});

describe('Ρυθμίσεις › Υπηρεσίες στελεχών', () => {
  it('shows the groups, the services, the limits and the carry', () => {
    const out = flat(render(withGroups, 'templates', { tab: 'cadreDuty' }, CadreDutyCard as ComponentType<never>));
    expect(out).toContain('data-cadre-duty-set');
    expect(out).toContain('value="ΑΥΔΜ"');
    expect(out).toContain('value="Αξιωματικός ΑΥΔΜ"');
    expect(out).toContain('Αξιωματικοί, τον μήνα');
    expect(out).toContain('Ανάπαυση μετά από 24ωρη');
    expect(out).toContain('+ Νέα ομάδα…');
  });
  it('the code in the cell takes up to 8 letters (main #418; before 4: Michael 26/11)', () => {
    const out = flat(render(withGroups, 'templates', { tab: 'cadreDuty' }, CadreDutyCard as ComponentType<never>));
    expect(out).toMatch(/id="sv-s-[^"]+"[^>]*maxLength="8"/);
  });
});

describe('«Στοιχεία υπηρεσιών» of a member', () => {
  it('shows the group, the limit and the restrictions', () => {
    const c = withGroups.state.cadreList[0];
    const out = flat(
      render(withGroups, 'cadre', {}, DutyPersonDialog as ComponentType<never>, { c, onClose: () => {} }),
    );
    expect(out).toContain('Στοιχεία υπηρεσιών');
    expect(out).toContain('Ελαφράς υπηρεσίας');
    expect(out).toContain('Όχι 24ωρες');
    expect(out).toContain('Μέρες της εβδομάδας που δεν θέλει');
  });
});

describe('MonthGrid with bands and narrow columns', () => {
  it('draws a band over the full width and the extra tail columns', () => {
    const days = planDays(withGroups.state.settings, '2026-11');
    const rows: GridRow[] = [
      { id: 'band:x', head: null, cells: [], band: 'ΟΜΑΔΑ' },
      { id: 'a', head: 'ΑΝΘ', cells: [], tails: ['3', '4', '—'] },
    ];
    const out = flat(
      H.renderIn(
        withGroups,
        'cadre',
        {},
        createElement(MonthGrid, {
          days,
          rows,
          headLabel: 'Στελέχη',
          tailLabels: ['Σ', 'Όριο', 'Μεταφ.'],
          menu: () => null,
        }),
      ),
    );
    expect(out).toContain('data-band="band:x"');
    expect(out).toContain('colSpan="34"');
    expect(out).toContain('class="mg-tail mg-tail--n">Σ<');
    expect(out).toContain('class="mg-tail mg-tail--n">4<');
  });
});
