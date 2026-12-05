// «Στελέχη» › Άδειες και απαλλαγές, Πρόγραμμα αδειών (Michael 17/11): the screens built on core/cadre/balance.ts and plan.ts.
// The numbers themselves are tested in cadre-balance.test.ts and cadre-plan.test.ts; here: what the screens show.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { CadreLeaveCard } from '../src/renderer/pages/settings/ui/sections/CadreLeaveCard';
import { LeaveTab } from '../src/renderer/widgets/cadre-sheet/ui/LeaveTab';
import { MonthGrid, type GridRow } from '../src/renderer/shared/ui';
import { StatusWarnings } from '../src/renderer/features/cadre-edit/ui/StatusWarnings';
import { planDays } from '../src/shared/cadrePlan';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
const render = (view: string, params: Record<string, unknown>, comp: ComponentType<never>, props: object = {}) =>
  H.renderIn(world, view, params, createElement(comp as ComponentType<object>, props));
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');

describe('Στελέχη › Πρόγραμμα αδειών (nav param cview=plan)', () => {
  it('shows the two views, the month of today, one row per active member and the legend', () => {
    const out = flat(render('cadre', { cview: 'plan' }, CadreScreen));
    expect(out).toContain('data-cadre-plan');
    expect(out).toContain('Πρόγραμμα αδειών');
    expect(out).toContain('Νοέμβριος 2026');
    expect(out).toContain('class="mg-table"');
    const members = world.state.cadreList.filter((c) => c.active).length;
    expect(out.match(/<tr data-row=/g)?.length ?? 0).toBe(members);
    expect(out).toContain('Δεν θέλει υπηρεσία (μόνο για το πρόγραμμα');
    expect(out).toContain('>ΣΚ<');
  });
  it('the list view has one column per kind of leave and the Απαλλ. column and the «Άδειες σε Excel» button', () => {
    const out = flat(render('cadre', {}, CadreScreen));
    expect(out).toContain('Περισσότερα'); // «Άδειες σε Excel» is a row of this menu since UX step 5a
    expect(out).toContain('>ΚΑ<');
    expect(out).toContain('>ΑΜΔ<');
    expect(out).toContain('>Απαλλ.<');
    expect(out).toContain('class="cadre-tbl"');
  });
});

describe('«Άδειες και απαλλαγές» of the member card', () => {
  it('shows a tile per default kind (30 and 10 days) and the exemptions card', () => {
    const c = world.state.cadreList[0];
    const out = flat(
      render('cadre', {}, LeaveTab as ComponentType<never>, {
        c,
        year: 2026,
        setYear: () => {},
        years: [2025, 2026],
        onApal: () => {},
      }),
    );
    expect(out).toContain('data-lv-quota="ka"');
    expect(out).toContain('data-lv-quota="amd"');
    expect(out).toMatch(/από 30 · πήρε/);
    expect(out).toMatch(/από 10 · πήρε/);
    expect(out).toContain('Καρτέλα απαλλαγών');
    expect(out).toContain('Αρχικό υπόλοιπο…');
    expect(out).toContain('Αποθήκευση σε Excel');
  });
});

describe('Ρυθμίσεις › Μονάδα και έντυπα › Άδειες και απαλλαγές στελεχών', () => {
  it('shows the default kinds, how days count and the exemption rules', () => {
    const out = flat(render('templates', { tab: 'unit' }, CadreLeaveCard as ComponentType<never>));
    expect(out).toContain('Άδειες και απαλλαγές στελεχών');
    expect(out).toContain('value="Κανονική άδεια"');
    expect(out).toContain('value="Άδεια μικρής διάρκειας"');
    expect(out).toContain('Ημερολογιακές');
    expect(out).toContain('Λήγουν στο τέλος της χρονιάς');
  });
});

describe('MonthGrid', () => {
  it('draws a header cell per day, shades weekends and holidays, and puts the cell text and the ✕ mark', () => {
    const days = planDays(world.state.settings, '2026-11');
    const rows: GridRow[] = [
      {
        id: 'a',
        head: 'ΑΝΘ ΔΟΚΙΜΟΣ',
        tail: '5',
        cells: [{ text: 'ΚΑ', cls: 'mg-ka', tip: 'Κανονική άδεια' }, { mark: true }],
      },
    ];
    const out = flat(
      H.renderIn(
        world,
        'cadre',
        {},
        createElement(MonthGrid, { days, rows, headLabel: 'Στελέχη', tailLabel: 'Μένουν 2026', menu: () => null }),
      ),
    );
    expect(out.match(/class="mg-d/g)?.length).toBe(30);
    expect(out).toContain('is-we');
    expect(out).toContain('data-row="a"');
    expect(out).toContain('is-we mg-ka">ΚΑ<');
    expect(out).toContain('aria-label="Δεν θέλει υπηρεσία"');
    expect(out).toContain('class="mg-tail">5<');
  });
});

describe('warnings of the «Κατάσταση» dialog', () => {
  it('shows a ⚠ for a leave kind below 0 and for missing exemptions, and nothing when there is none', () => {
    const with2 = flat(
      H.renderIn(
        world,
        'cadre',
        {},
        createElement(StatusWarnings, { over: [{ name: 'Κανονική άδεια', year: 2026, left: -2.5 }], apalOver: -1 }),
      ),
    );
    expect(with2).toContain('⚠ Κανονική άδεια 2026: θα μείνει -2,5 μέρες');
    expect(with2).toContain('⚠ Δεν έχει αρκετές απαλλαγές: θα μείνουν -1');
    expect(
      flat(H.renderIn(world, 'cadre', {}, createElement(StatusWarnings, { over: [], apalOver: null }))),
    ).not.toContain('⚠');
  });
});
