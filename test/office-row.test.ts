// The office buttons of a total (step 3a): the number on each button is what the page shows for that office, the buttons
// add up to the total, the lines follow the tree, and a switch of the office keeps the screen.
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { strengthOn } from '../src/core/duty/indexes';
import { emptyState, type AppState } from '../src/core/model/state';
import { allOf, mergeStates, type OrgFile } from '../src/core/org';
import { strengthView } from '../src/core/outs/strengthView';
import { statusOfficeCounts } from '../src/renderer/pages/statuses/model/officeCounts';
import { statusCounts, type StatusTab } from '../src/renderer/pages/statuses/model/view';
import { pageItems, tilesOf } from '../src/renderer/pages/statuses/model/whoView';
import { ALL, OrgCtx, ScopeCtx, StoreCtx, keptRoute, type ScopeValue } from '../src/renderer/shared/model';
import { OfficeRow, cadreCounts, hkaiTotals, officeRows, strengthCounts } from '../src/renderer/widgets/office-row';
import { personMap } from '../src/shared/rules';
import { fakePeople } from './fixtures';

const T = '2026-12-29';

function officeState(n: number, typed = false): AppState {
  const s = emptyState();
  s.people = fakePeople(n).map((p, i) => ({ ...p, active: i !== 1, ...(i === 2 && { inOn: '2027-01-05' }) }));
  if (typed) s.settings = { ...s.settings, cadre: { Λοχίες: 3 } };
  else
    s.cadreList = Array.from({ length: 4 }, (_, i) => ({
      id: 'k' + i,
      rank: 'Λοχίας',
      hk: '',
      last: 'ΣΤΕΛΕΧΟΣ' + i,
      first: 'Α',
      spec: '',
      active: i !== 3,
    }));
  s.cadreAbs = typed ? [] : [{ id: 'a0', cid: 'k0', kind: 'ka', from: T, to: T }];
  s.statuses = [
    { id: 's0', pid: 4, type: 'LEAVE', kind: 'Κανονική', from: T, to: '2027-01-03' },
    { id: 's1', pid: 5, type: 'EY', from: T, to: T },
    { id: 's2', pid: 6, type: 'PUN', from: T, to: T },
    { id: 's3', pid: 7, type: 'APS', from: T, to: T },
  ];
  s.requests = [{ id: 'r0', pid: 8, date: T, text: 'άδεια' }] as AppState['requests'];
  return s;
}

const org = {
  self: { id: 'U', name: 'Μονάδα', level: 'unit' },
  children: [
    { id: 'A', name: '1ος Λόχος', level: 'company', last: { at: '2026-12-29 08:00' } },
    { id: 'B', name: '2ος Λόχος', level: 'company', last: { at: '2026-12-29 08:00' } },
    { id: 'N', name: 'χωρίς εφαρμογή', level: 'company', noApp: true },
  ],
  below: [
    { id: 'A1', name: '1η Διμοιρία', level: 'company', tier: 20, up: 'A', via: 'A', last: { at: '2026-12-29 08:00' } },
  ],
  remindDays: 3,
} as unknown as OrgFile;

const unit = officeState(9);
const offices = [
  { office: { id: 'U', level: 'unit' as const, name: 'Μονάδα' }, state: unit, own: true as const },
  { office: { id: 'A', level: 'company' as const, name: '1ος Λόχος' }, state: officeState(12) },
  { office: { id: 'A1', level: 'company' as const, name: '1η Διμοιρία' }, state: officeState(10) },
  { office: { id: 'B', level: 'company' as const, name: '2ος Λόχος' }, state: officeState(15, true) },
];
const joined = mergeStates(offices, unit.settings, { self: 'U', rules: unit.rules });
const total = (m: Map<string, number>) => [...m.values()].reduce((a, n) => a + n, 0);
const present = new Set(offices.map((o) => o.office.id));

describe('the number on an office button is what the page shows', () => {
  it('Στρατιώτες and Δύναμη: the soldiers of the strength', () => {
    const m = strengthCounts(T, undefined)(joined);
    expect(total(m)).toBe(strengthOn(joined, T).length);
    expect(total(m)).toBe(strengthView(joined, T, 600).total);
    expect(m.get('A')).toBe(strengthOn(offices[1].state, T).length);
  });
  it('Δύναμη of the cadre and of everybody', () => {
    const cadre = total(strengthCounts(T, 'cadre')(joined));
    expect(cadre).toBe(joined.cadreList.filter((c) => c.active).length);
    expect(total(strengthCounts(T, 'all')(joined))).toBe(cadre + strengthOn(joined, T).length);
  });
  it('Στελέχη: the active members', () => {
    const m = cadreCounts(joined);
    expect([m.get('U'), m.get('A'), m.get('B')]).toEqual([3, 3, undefined]);
    expect(total(m)).toBe(joined.cadreList.filter((c) => c.active).length);
  });
  it('ΗΚΑΙ: the total of the day, with the typed cadre numbers of an office with no list', () => {
    const m = hkaiTotals(T)(joined);
    expect(total(m)).toBe(hkaiCounts(joined, T).total);
    expect(m.get('B')).toBe(hkaiCounts(offices[3].state, T).total);
  });
  it('a status page: the tile «Όλα» for each choice, and the waiting requests', () => {
    const items = (tab: Exclude<StatusTab, 'req'>) => pageItems(joined, personMap(joined.people), tab, T, 600);
    for (const tab of ['med', 'pun', 'leave', 'kin'] as const)
      for (const who of ['s', 'c', 'all'] as const) {
        const m = statusOfficeCounts(tab, who, T, 600)(joined);
        expect([tab, who, total(m)]).toEqual([tab, who, tilesOf(items(tab), who, T)[0].n]);
      }
    expect(total(statusOfficeCounts('leave', 'all', T, 600)(joined))).toBeGreaterThan(4);
    expect(total(statusOfficeCounts('req', 's', T, 600)(joined))).toBe(
      statusCounts(joined, personMap(joined.people), T, 600).req,
    );
  });
});

describe('the lines of buttons', () => {
  const counts = strengthCounts(T, undefined)(joined);
  const rows = (shown: string | null) => officeRows({ org, shown, present, counts });
  const brief = (shown: string | null) =>
    rows(shown).map((l) => l.map((c) => (c.pressed ? '*' : '') + c.label + ' ' + c.n));
  it('one line: all, the own office, each child with an app; they add up to the first', () => {
    const [line, ...more] = rows(ALL);
    expect(more).toEqual([]);
    expect(line.map((c) => c.label)).toEqual(['Όλη η Μονάδα', 'Μονάδα (εδώ)', '1ος Λόχος', '2ος Λόχος']);
    expect(line.map((c) => c.to)).toEqual([ALL, null, 'sub:A', 'B']);
    expect(line.slice(1).reduce((a, c) => a + c.n!, 0)).toBe(line[0].n);
    expect(line[0].n).toBe(total(counts));
  });
  it('a second line under an office with offices below', () => {
    expect(brief('sub:A')[1]).toEqual([
      '*Όλος ο 1ος Λόχος ' + (counts.get('A')! + counts.get('A1')!),
      '1ος Λόχος (μόνο αυτό) ' + counts.get('A'),
      '1η Διμοιρία ' + counts.get('A1'),
    ]);
    expect(rows('A1')[1].map((c) => c.pressed)).toEqual([false, false, true]);
    expect(rows('A1')[0].find((c) => c.pressed)?.label).toBe('1ος Λόχος');
    expect(rows('A')[1][1].pressed).toBe(true);
    expect(rows(null)[0][1].pressed).toBe(true);
  });
  it('no own button when the own office has nobody, no number before the total is read', () => {
    const [line] = officeRows({ org, shown: 'B', present: new Set(['A', 'B']) });
    expect(line.map((c) => c.key)).toEqual([ALL, 'A', 'B']);
    expect(line.every((c) => c.n === undefined)).toBe(true);
  });
  it('«Όλο το …» follows the noun or the ordinal of the name, else the level', () => {
    const of = (name: string, tier?: number) => allOf({ id: 'x', name, level: 'unit', ...(tier && { tier }) } as never);
    expect([of('1η ΙΛΗ'), of('2ος Λόχος'), of('50 ΕΜΑ'), of('107 Μοίρα'), of('Άλφα')]).toEqual([
      'Όλη η 1η ΙΛΗ',
      'Όλος ο 2ος Λόχος',
      'Όλο το 50 ΕΜΑ',
      'Όλη η 107 Μοίρα',
      'Όλη η Άλφα',
    ]);
  });
});

describe('a switch of the office keeps the screen', () => {
  const params = {
    ptab: 'cal',
    calmonth: '2026-11',
    calq: 'ΠΑΠ',
    calroom: '3',
    person: 4,
    gseat: 'x',
    filter: 'sub:A',
  };
  it('keeps the tab, the month and the filters, and drops people, rooms and seats', () => {
    expect(keptRoute('A', 'people', params)).toEqual({
      view: 'people',
      params: { ptab: 'cal', calmonth: '2026-11', calq: 'ΠΑΠ' },
    });
  });
  it('a screen the other office does not have opens «Σήμερα»; the own office has every screen', () => {
    expect(keptRoute('A', 'reports', {})).toBeUndefined();
    expect(keptRoute(null, 'reports', {})).toEqual({ view: 'reports', params: {} });
  });
});

describe('OfficeRow', () => {
  const scope: ScopeValue = {
    office: null,
    all: [],
    allState: joined,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  const html = (o: OrgFile | null) =>
    renderToStaticMarkup(
      h(
        OrgCtx.Provider,
        { value: { org: o } as never },
        h(
          ScopeCtx.Provider,
          { value: scope },
          h(StoreCtx.Provider, { value: { state: joined, today: T } as never }, h(OfficeRow, { count: cadreCounts })),
        ),
      ),
    );
  it('draws the buttons with their numbers', () => {
    expect(html(org)).toContain('aria-pressed="true">Όλη η Μονάδα<span class="cnt">9</span>');
  });
  it('draws nothing with nothing below, on a desk that is not main, or before any office has sent', () => {
    expect(html(null)).toBe('');
    expect(html({ ...org, children: [], below: [] })).toBe('');
    expect(
      html({
        ...org,
        desks: [
          { id: 'main', name: 'Α' },
          { id: 'd2', name: 'Β' },
        ],
        desk: 'd2',
      }),
    ).toBe('');
    expect(html({ ...org, below: [], children: org.children.map((c) => ({ ...c, last: undefined })) })).toBe('');
  });
});
