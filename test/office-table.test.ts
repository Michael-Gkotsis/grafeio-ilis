// The table with one row for each office of a total (step 3b): its lines, its numbers against each office alone, and the
// pages «Δύναμη» and «ΗΚΑΙ» of a total (read only, no sheets).
// biome-ignore-all format: dense test code, one line per check
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { cadreDay, cadreMembersOn, countOf, unnamedOf } from '../src/core/cadre/cadreDay';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { strengthAt } from '../src/core/duty/presence';
import type { AppState } from '../src/core/model/state';
import { officeNodes, type OrgFile } from '../src/core/org';
import { strengthView } from '../src/core/outs/strengthView';
import { officeTotal, officeValues } from '../src/renderer/pages/strength/model/officeValues';
import { leftOut, tableRows, type OfficeValues } from '../src/renderer/widgets/office-table';
import { OrgCtx, ScopeCtx, type OrgValue, type ScopeValue } from '../src/renderer/shared/model';
import { StrengthScreen } from '../src/renderer/pages/strength';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import * as H from './support/screens-harness';
import { DAYS, SELF, office, world } from './support/joined-world';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));

const child = (i: number) => ({ ...office(i), last: { at: '2026-12-09T09:00', file: 'a' } });
const ORG: OrgFile = {
  self: { id: SELF, level: 'unit', name: 'Μονάδα' },
  children: [child(1), child(2), child(3), { ...office(4), noApp: true }, office(5)],
  remindDays: 1,
};
const under: OrgFile = { ...ORG, below: [{ id: 'd1', level: 'company', name: '1η Διμοιρία', up: 'c1', via: 'c1' }] };
const values: OfficeValues = new Map([['unit', [2, 2, 0, 0]], ['c1', [10, 8, 1, 1]], ['d1', [5, 4, 0, 1]], ['c2', [0, 0, 0, 0]]]);
const cells = (open: string[] = [], root?: string) =>
  tableRows(officeNodes(under, true, root), values, new Set(open)).map(l => [l.name, l.depth, l.cells.join(' '), l.to, l.twist]);

describe('the lines of the table', () => {
  it('a line is the sum of the offices under it; an office with no numbers is no line', () => {
    expect(cells()).toEqual([
      ['Μονάδα', 0, '2 2 0 0', null, undefined],
      ['1ος Λόχος', 0, '15 12 1 2', 'sub:c1', 'closed'],
      ['2ος Λόχος', 0, '0 0 0 0', 'c2', undefined],
    ]);
  });
  it('open: the office alone first, then the offices under it', () => {
    expect(cells(['c1']).slice(1, 4)).toEqual([
      ['1ος Λόχος', 0, '15 12 1 2', 'sub:c1', 'open'],
      ['1ος Λόχος (μόνο αυτό)', 1, '10 8 1 1', 'c1', undefined],
      ['1η Διμοιρία', 1, '5 4 0 1', 'd1', undefined],
    ]);
  });
  it('«<child> · όλο»: the child alone, then the offices under it', () => {
    expect(cells([], 'c1').map(l => l[0])).toEqual(['1ος Λόχος (μόνο αυτό)', '1η Διμοιρία']);
  });
  it('names the offices it leaves out, with the reason', () => {
    expect(leftOut(officeNodes(under, true), values)).toEqual([
      '3ος Λόχος (δεν έστειλε πακέτο)', '4ος Λόχος (χωρίς εφαρμογή)', '5ος Λόχος (δεν έστειλε πακέτο)',
    ]);
  });
});

describe('the numbers of «Δύναμη» by office', () => {
  it.each([1, 2, 3])('seed %i: each line = the office alone, the lines = the counters (soldiers, cadre, all)', seed => {
    const { all, joined } = world(seed);
    const atOf = (s: AppState, d: string) => strengthAt(s.rules, d, '', 0);
    for (const d of DAYS.slice(0, 6)) {
      const v = strengthView(joined, d, atOf(joined, d), r => strengthAt(r, d, '', 0));
      for (const who of ['soldiers', 'cadre', 'all'] as const) {
        const day = who === 'soldiers' ? null : cadreDay(joined, d);
        const got = officeValues(joined.joined!, v, day, who);
        const total = officeTotal(v, day, who);
        expect([...got.values()].reduce((a, r) => a.map((x, i) => x + r[i]), [0, 0, 0, 0])).toEqual(total);
        for (const o of all) {
          const s = o.state;
          const sv = strengthView(s, d, atOf(s, d));
          const own = cadreDay(s, d);
          const c = own.named ? countOf(cadreMembersOn(s, d), unnamedOf(own)) : { total: own.fixedTotal, present: own.fixedTotal, kol: 0, away: 0 };
          const sold = who === 'cadre' ? [0, 0, 0, 0] : [sv.total, sv.present, sv.kol, sv.absent];
          const cad = who === 'soldiers' ? [0, 0, 0, 0] : [c.total, c.present, c.kol, c.away];
          expect(got.get(o.office.id), o.office.name + ' ' + d + ' ' + who).toEqual(sold.map((x, i) => x + cad[i]));
        }
      }
    }
  });
});

let w: H.World;
let joined: AppState;
beforeAll(async () => {
  H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); w = await H.makeWorld();
  joined = world(2).joined;
});

const render = (screen: ComponentType<object>, view: string, params: Record<string, unknown>, all = true) => {
  const scope: ScopeValue = { office: null, all: all ? [child(1), child(2), child(3)] : null, loading: false, setScope() {}, notice: null, closeNotice() {} };
  const org = { org: ORG, loaded: true } as unknown as OrgValue;
  const el = createElement(OrgCtx.Provider, { value: org }, createElement(ScopeCtx.Provider, { value: scope }, createElement(screen)));
  return H.renderIn({ ...w, store: { ...w.store, state: joined } }, view, params, el);
};

describe('«Δύναμη» and «ΗΚΑΙ» of a total', () => {
  it('«Δύναμη»: the table, the offices left out, the office of each name, the paper of the sum, no platoon filter', () => {
    const h = render(StrengthScreen, 'strength', { strengthDate: DAYS[3] });
    expect(h).toContain('officetable');
    expect(h).toContain('Δεν μετράνε εδώ: 4ος Λόχος (χωρίς εφαρμογή), 5ος Λόχος (δεν έστειλε πακέτο)');
    expect(h).toContain('Συγκεντρωτική δύναμη (Excel)');
    expect(h).toMatch(/class="strength__range">\s*<span class="ui-badge/);
    expect(h).not.toContain('Ουλαμός');
    expect(h).not.toContain('+ Δήλωσε κατάσταση');
  });
  it('«ΗΚΑΙ»: the strip, the table and the names; no sheet, no export, no card that writes', () => {
    const h = render(HkaiScreen, 'hkai', { hkaiDate: DAYS[3] });
    const k = hkaiCounts(joined, DAYS[3]);
    expect(h).toContain('Όλη η Μονάδα');
    expect(h).toContain('Από πού βγαίνει κάθε αριθμός');
    expect(h).toMatch(new RegExp('<th scope="row">\\s*Σύνολο\\s*</th>\\s*<td class="officetable__num">\\s*' + k.total + '\\s*</td>'));
    expect(h).not.toContain('Δες το χαρτί');
    expect(h).not.toContain('paper-dock');
    expect(h).not.toContain('Στήσιμο της ΗΚΑΙ');
  });
  it('outside a total neither page has the table', () => {
    for (const [screen, view] of [[StrengthScreen, 'strength'], [HkaiScreen, 'hkai']] as const) {
      const h = render(screen as ComponentType<object>, view, {}, false);
      expect(h).not.toContain('officetable');
      expect(h).not.toContain('Συγκεντρωτική δύναμη (Excel)');
    }
  });
});
