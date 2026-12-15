// biome-ignore-all format: dense test code, one line per check
// PA.3: the three views of «Δύναμη» (route param svWho): the default is the page as it was, «Στελέχη» and «Όλοι» are new.
// Data: the screens harness (12 soldiers and the bench cadre, clock frozen). The first render only: the chart and the ΗΚΑΙ
// mark are made after the first paint, so the markup has no chart yet (and no «ΗΚΑΙ ✓»).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { StrengthScreen } from '../src/renderer/screens/other';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld();
});
const render = (params: Record<string, unknown>) =>
  H.renderIn(world, 'strength', params, createElement(StrengthScreen as ComponentType<object>));
const pressed = (h: string) => [...h.matchAll(/aria-pressed="true">\s*(Στρατιώτες|Στελέχη|Όλοι)\s*</g)].map(m => m[1]);

describe('οι τρεις όψεις της Δύναμης', () => {
  it('χωρίς παράμετρο: στρατιώτες, όπως πάντα, χωρίς τίποτα από τα στελέχη', () => {
    const h = render({});
    expect(pressed(h)[0]).toBe('Στρατιώτες');
    expect(h).toContain('strength__groups'); expect(h).not.toContain('strength__cadre'); expect(h).not.toContain('strength__two');
    expect(h).toContain('Έλεγχος');
  });
  it('άγνωστη τιμή = στρατιώτες', () => {
    expect(render({ svWho: 'x' })).toContain('strength__groups');
  });
  it('Στελέχη: τέσσερις μετρητές με έλεγχο, πίνακας ομάδων, λόγοι, υπηρεσίες και χώρος για το γράφημα', () => {
    const h = render({ svWho: 'cadre' });
    expect(pressed(h)).toContain('Στελέχη');
    expect(h).toContain('Στελέχη · '); expect(h).toContain('ίδια νούμερα με τις γραμμές στελεχών της ΗΚΑΙ');
    expect(h).toContain('Δύναμη στελεχών'); expect(h).toContain('Ανά ομάδα βαθμών (γραμμές της ΗΚΑΙ)');
    expect(h).toContain('Σύνολο'); expect(h).toContain('Απόντες ανά λόγο'); expect(h).toContain('Κωλυόμενοι ανά λόγο'); expect(h).toContain('Σε υπηρεσία σήμερα');
    expect(h).not.toContain('strength__groups'); expect(h).not.toContain('Ουλαμός');
    expect(h).not.toContain('ΗΚΑΙ ✓');    // made after the first paint
  });
  it('Όλοι: δύο στήλες με τους δικούς τους μετρητές, η γραμμή «ΗΚΑΙ: a + b = n» και το κουμπί προς την ΗΚΑΙ', () => {
    const h = render({ svWho: 'all' });
    expect(pressed(h)).toContain('Όλοι');
    expect(h).toContain('Στρατιώτες · '); expect(h).toContain('Στελέχη · ');
    expect(h).toMatch(/ΗΚΑΙ: \d+ \+ \d+ = \d+ · Παρόντες/); expect(h).toContain('Άνοιξε την ΗΚΑΙ ›');
    expect(h).toContain('strength__two--even');
  });
  it('οι μετρητές, η αναζήτηση, το «Πώς μετράει;» και τα κουμπιά μένουν και στις τρεις όψεις', () => {
    for (const svWho of [undefined, 'cadre', 'all']) {
      const h = render(svWho ? { svWho } : {});
      for (const w of ['Δύναμη', 'Παρόντες', 'Κωλυόμενοι', 'Απόντες', 'Πώς μετράει;', '+ Δήλωσε κατάσταση', 'Άνοιξε την ΗΚΑΙ', 'type="search"'])
        expect(h, String(svWho) + ' ' + w).toContain(w);
    }
  });
  it('το φίλτρο μετρητή δουλεύει και στα στελέχη (svCat δεν μένει, αλλά το κουμπί είναι πατημένο μέσα στην όψη)', () => {
    const h = render({ svWho: 'cadre', svCat: 'away' });
    expect(h).toContain('aria-pressed="true"');
  });
});
