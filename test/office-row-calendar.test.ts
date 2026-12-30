/**
 * The calendars of a total: rows office by office with a band for each, no platoon or room, groups by office in the
 * «Ημερολόγιο κωλυομένων», and the office name (with its space) only while several offices show.
 * @see src/renderer/pages/people/model/calOffices.ts
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { JoinedInfo } from '../src/core/model/joined';
import type { AppState } from '../src/core/model/state';
import { imerGroups } from '../src/core/statuses/imer';
import { byOffice, officeBands } from '../src/renderer/pages/people/model/calOffices';
import { OfficeTag } from '../src/renderer/entities/person';
import { totalColHead } from '../src/renderer/shared/lib/officeWords';
import { ScopeCtx } from '../src/renderer/shared/model/scope';

const joined = {
  parts: [
    { id: 'own', name: 'Διοίκηση', own: true, slot: -1, hkTime: '' },
    { id: 'a', name: '1η ΙΛΗ', slot: 0, hkTime: '' },
    { id: 'b', name: '2η ΙΛΗ', slot: 1, hkTime: '' },
  ],
  cadreFixed: {},
  svcAway: false,
  seats: {},
} as JoinedInfo;
// soldier numbers: office slot k gives (k + 1) * 1_000_000 + id
const rows = [2_000_001, 1_000_001, 5, 2_000_002, 1_000_002].map((id) => ({ p: { id } }));

describe('the month calendar of a total', () => {
  it('puts the rows office by office, own first, and keeps the order inside an office', () => {
    expect(byOffice(rows, joined).map((r) => r.p.id)).toEqual([5, 1_000_001, 1_000_002, 2_000_001, 2_000_002]);
  });
  it('draws one band before each office with the number of its rows', () => {
    const sorted = byOffice(rows, joined);
    const grid = sorted.map((r) => ({ id: String(r.p.id), head: null, cells: [] }));
    const out = officeBands(grid, sorted, joined);
    expect(out.map((r) => (r.band ? renderToStaticMarkup(r.band as never) : r.id))).toEqual([
      '<b>Διοίκηση · 1</b>',
      '5',
      '<b>1η ΙΛΗ · 2</b>',
      '1000001',
      '1000002',
      '<b>2η ΙΛΗ · 2</b>',
      '2000001',
      '2000002',
    ]);
  });
});

describe('the Ημερολόγιο κωλυομένων of a total', () => {
  it('has one group for each office that has people, never a platoon', () => {
    const people = rows.map((r) => ({ id: r.p.id, last: 'Α' + r.p.id, first: '', active: true, room: 1 }));
    const s = { people, joined, settings: {} } as unknown as AppState;
    expect(imerGroups(s, '2026-12-01').map((g) => [g.unit, g.rooms, g.rows.length])).toEqual([
      ['Διοίκηση', '', 1],
      ['1η ΙΛΗ', '', 2],
      ['2η ΙΛΗ', '', 2],
    ]);
  });
});

describe('OfficeTag', () => {
  const draw = (all: boolean) =>
    renderToStaticMarkup(
      createElement(
        ScopeCtx.Provider,
        { value: { all: all ? [] : undefined } as never },
        createElement('span', null, 'ΝΙΚΑΣ', createElement(OfficeTag, { sub: '1η ΙΛΗ' })),
      ),
    );
  it('adds nothing, not even a space, in one office', () => expect(draw(false)).toBe('<span>ΝΙΚΑΣ</span>'));
  it('adds a space and the name in a total', () => expect(draw(true)).toMatch(/^<span>ΝΙΚΑΣ (<!-- -->)?<span.*1η ΙΛΗ/));
});

describe('the office column of the Στρατιώτες list of a total', () => {
  const company = (name: string) => ({ name, level: 'company' as const });
  it('says «Λόχος» or «Ίλη» for companies, the level for one level, «Γραφείο» for mixed levels', () => {
    const offices = [{ name: 'Τάγμα', level: 'unit' as const }, company('1ος'), company('2ος')];
    expect(totalColHead(offices, new Set(['1ος', '2ος']))).toBe('Λόχος');
    expect(totalColHead(offices, new Set(['1ος', '2ος']), ['ili'])).toBe('Ίλη');
    expect(totalColHead(offices, new Set(['Τάγμα']))).toBe('Μονάδα');
    expect(totalColHead(offices, new Set(['Τάγμα', '1ος']))).toBe('Γραφείο');
  });
});
