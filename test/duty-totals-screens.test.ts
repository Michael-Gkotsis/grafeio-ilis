// The screens of the duty totals: Στελέχη › Υπηρεσίες στελεχών › «Έλεγχος» and the soldiers' table.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { soldierTally } from '../src/core/cadre/dutyTallyPeople';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { DutyTotals } from '../src/renderer/widgets/duty-totals';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

const soldiers = (params: Record<string, unknown>, people = soldierTally(world.state)) =>
  H.renderIn(
    world,
    'guard',
    params,
    createElement(DutyTotals as unknown as ComponentType<Record<string, unknown>>, {
      who: 'soldiers',
      people: people.people,
      cols: people.cols,
      find: null,
      keep: () => true,
    }),
  );

describe('the soldiers', () => {
  it('has the choices, the two buttons and the sum lines', () => {
    const out = soldiers({});
    for (const word of ['Όλες', '3 μήνες', 'Ανά υπηρεσία', 'Ανά μήνα', 'Αποθήκευση σε Excel', 'Εκτύπωση'])
      expect(out).toContain(word);
    expect(out).toContain('Σύνολο');
    expect(out).toContain('Μέσος όρος');
    expect(out).not.toContain('NaN');
  });
  it('asks for a shorter period before it draws a long one by day', () => {
    const out = soldiers({ dtby: 'd', dtf: '2026-01-01', dtt: '2026-12-31' });
    expect(out).toContain('Ανά μέρα φαίνονται ως 3 μήνες.');
    expect(out).toContain('Δείξε τους τελευταίους 3 μήνες');
  });
  it('says when the period has no duties and when there is nobody', () => {
    expect(soldiers({ dtf: '2020-01-01', dtt: '2020-01-31' })).toContain('Δεν υπάρχουν υπηρεσίες σε αυτό το διάστημα.');
    expect(soldiers({}, { people: [], cols: [] })).toContain('Δεν υπάρχουν στρατιώτες.');
  });
  it('takes junk parameters as the defaults', () => {
    expect(soldiers({ dtf: 'x', dtt: 7, dtby: 'zz' })).toContain('Ανά υπηρεσία');
  });
});

describe('the cadre', () => {
  it('has the part «Έλεγχος»', () => {
    const out = H.renderIn(world, 'cadre', { cview: 'duty', cpart: 'check' }, createElement(CadreScreen));
    expect(out).toContain('Έλεγχος');
    expect(out).toContain('Ανά εβδομάδα');
  });
});
