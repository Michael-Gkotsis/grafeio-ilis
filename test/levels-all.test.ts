// Office levels PR 1.5: «Όλη η Μονάδα» (collective, read only): the table of «Σήμερα», the decision per screen, the store, the guard.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { isUnit } from '../src/core/model/mode';
import type { OrgFile } from '../src/core/org';
import type { OrgRowLine } from '../src/shared/ipc/org';
import { ALL, GUARD, allBannerText, allScreen, scopeHide, shownCopy, switchLabel } from '../src/renderer/app/scopeModel';
import { readOnlyStore } from '../src/renderer/app/scopeStore';
import { scopeSections } from '../src/renderer/app/ScopeSwitch';
import { orgMock, mockMerged } from '../src/renderer/shared/api/orgMock';
import { ScopeCtx, Writable, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { isShown } from '../src/renderer/shared/lib/shown';
import {
  lateNote,
  lateOffices,
  officeColumn,
  seeWord,
  unitRows,
  unitTitle,
  unitTotal,
} from '../src/renderer/pages/unit-today';
import { emptyState } from '../src/shared/domain';
import { allFilters, gridOf } from '../src/renderer/pages/people';
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, last: 'Χ' + i, first: 'Ψ', asm: '1' })) as never;

const c = (id: string, name: string) => ({ id, level: 'company' as const, name });
const row = (total: number) => ({ total, apo: 5, kol: 2, avail: total - 7, guardsN: 4 });
const lines: OrgRowLine[] = [
  { office: c('c1', '1ος Λόχος'), row: row(40), last: { at: '2026-12-09T09:05:00', file: 'a' }, fresh: { ok: true } },
  {
    office: c('c2', '2ος Λόχος'),
    row: row(30),
    last: { at: '2026-12-05T10:00', file: 'b' },
    fresh: { ok: false, late: 4 },
  },
  { office: c('c3', '3ος Λόχος'), row: null, fresh: { ok: false, late: -1 } },
];

describe('«Σήμερα · Όλη η Μονάδα»', () => {
  it('has one row per office, with the freshness words and empty numbers when no package came', () => {
    const rows = unitRows(lines);
    expect(rows.map((r) => [r.name, r.fresh, r.tone])).toEqual([
      ['1ος Λόχος', '✓ 09/12 09:05', 'ok'],
      ['2ος Λόχος', '⚠ 05/12 10:00', 'warn'],
      ['3ος Λόχος', 'Δεν ήρθε ακόμα πακέτο', 'bad'],
    ]);
    expect(rows[1].behind).toBe('4 μέρες πίσω');
    expect(rows[2].row).toBeNull();
  });
  it('totals only the offices that have a copy', () => {
    expect(unitTotal(unitRows(lines))).toEqual({ total: 70, apo: 10, kol: 4, avail: 56, guardsN: 8 });
    expect(unitTotal(unitRows([lines[2]]))).toBeNull();
  });
  it('says one late office with «Δες τον», several in one sentence, and skips an office with no copy', () => {
    expect(lateOffices(lines).map((l) => l.office.id)).toEqual(['c2']);
    const one = lateNote(lateOffices(lines))!;
    expect(one.title).toBe('Ο 2ος Λόχος δεν έστειλε πακέτο από 05/12. Τα νούμερά του είναι της 05/12.');
    expect(one.one?.office.id).toBe('c2');
    expect(seeWord(lines[1])).toBe('Δες τον');
    const two = lateNote([lines[1], { ...lines[0], fresh: { ok: false, late: 2 } }])!;
    expect(two.one).toBeNull();
    expect(two.title).toContain('2 γραφεία δεν έστειλαν πακέτο: 2ος Λόχος (από 05/12), 1ος Λόχος (από 09/12).');
    expect(lateNote([])).toBeNull();
  });
  it('names the column and the title by level', () => {
    expect(officeColumn(lines)).toBe('Λόχος');
    expect(officeColumn([{ ...lines[0], office: { ...lines[0].office, level: 'unit' } }])).toBe('Μονάδα');
    expect(unitTitle('unit')).toBe('Σήμερα · Όλη η Μονάδα');
    expect(unitTitle('brigade')).toBe('Σήμερα · Όλη η Ταξιαρχία');
  });
});

describe('the scope «Όλη η Μονάδα»', () => {
  it('has a collective page, three screens on the joined state, and a panel for every other screen', () => {
    expect(allScreen('home')).toBe('today');
    expect(['people', 'cadre', 'records'].map(allScreen)).toEqual(['merged', 'merged', 'merged']);
    for (const v of [
      'strength',
      'hkai',
      'guard',
      'outs',
      'reports',
      'hd',
      'weapons',
      'vehicles',
      'notes',
      'templates',
      'exchange',
    ]) {
      expect(allScreen(v)).toBe('pick');
    }
  });
  it('lists the same screens as a child office (Δύναμη and ΗΚΑΙ open the panel)', () => {
    expect(isShown({ hide: scopeHide() }, 'strength')).toBe(true);
    expect(isShown({ hide: scopeHide() }, 'templates')).toBe(false);
  });
  it('is the first row of the switch, and the banner counts the offices with a copy', () => {
    const org: OrgFile = {
      self: { id: 'u', level: 'unit', name: 'Μ' },
      children: [c('c1', '1ος Λόχος')],
      remindDays: 1,
    };
    const rows = scopeSections(org, ALL, '2026-12-09', () => {})[0].rows;
    expect(rows.map((r) => [r.key, r.value])).toEqual([
      [ALL, 'Τώρα'],
      ['own', undefined],
      ['c1', 'Δεν έχει στείλει'],
    ]);
    expect(switchLabel(org, null, true)).toBe('Όλη η Μονάδα');
    expect(allBannerText(3, 'unit')).toBe(
      'Βλέπεις όλη τη Μονάδα (3 λόχοι). Τα στοιχεία κάθε λόχου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.',
    );
    expect(allBannerText(2, 'brigade')).toContain('όλη την Ταξιαρχία (2 μονάδες)');
  });
  it('gives the joined state: people carry the office name, the settings are unit mode', () => {
    const r = mockMerged({ ...emptyState(), people: people(50) });
    if (!r.ok) throw new Error(r.error);
    expect(isUnit(r.state.settings)).toBe(true);
    expect(new Set(r.state.people.map((p) => p.sub))).toEqual(
      new Set(['1ος Λόχος', 'Λόχος Διοίκησης και Υποστήριξης', '3ος Λόχος']),
    );
  });
  it('shows the read-only sentence for a change and keeps the copy as the state', async () => {
    const say = vi.fn();
    const merged = { ...emptyState(), people: people(3) };
    const own = { state: emptyState(), today: '2026-12-09', tomorrow: '2026-12-10', boot: {} } as unknown as StoreValue;
    const store = readOnlyStore(own, merged, say);
    expect(store.state.people).toHaveLength(3);
    expect(await store.run({ t: 'x' } as never)).toBeNull();
    await store.undo();
    expect(say).toHaveBeenCalledTimes(2);
  });
  it('lets «orgMerged» through the guard, and blocks the own data', () => {
    expect(GUARD.orgMerged).toBe('pass');
    expect(GUARD.boot).toBe('fail');
    expect(GUARD.run).toBe('fail');
    expect(orgMock.orgMerged).toBeTypeOf('function');
  });
  it('hides <Writable> (the approve and reject buttons of «Αιτήσεις») in this scope too', () => {
    const at = (value: Partial<ScopeValue>) =>
      renderToStaticMarkup(
        createElement(
          ScopeCtx.Provider,
          {
            value: { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {}, ...value },
          },
          createElement(Writable, null, createElement('button', { type: 'button' }, 'Εγκρίθηκε')),
        ),
      );
    expect(at({})).toContain('Εγκρίθηκε');
    expect(at({ all: [c('c1', '1ος Λόχος')] })).toBe('');
    expect(at({ office: c('c1', '1ος Λόχος') })).toBe('');
  });
});

describe('the filters of Στρατιώτες in «Όλη η Μονάδα»', () => {
  it('leaves out the platoons and the rooms of the own office and counts the offices from the people', () => {
    expect(allFilters(true)).toEqual({ platoons: false, rooms: false, subNamesFromList: false, officeButtons: true });
    expect(allFilters(false)).toEqual({ platoons: true, rooms: true, subNamesFromList: true, officeButtons: false });
  });
  it('gives the «Λόχος / Ίλη» column more room only there', () => {
    const sub = (wide: boolean) => gridOf(false, false, true, true, false, wide)[0].split(' ');
    expect(sub(true).join(' ')).toContain('minmax(120px,1fr)');
    expect(sub(false).join(' ')).not.toContain('minmax(120px,1fr)');
  });
});

describe('the analyses of «Όλη η Μονάδα»', () => {
  it('are the own kept analyses on the joined state; a child office keeps its own', () => {
    const own = { analyses: ['own'], people: 1 };
    const copy = { analyses: undefined as string[] | undefined, people: 2 };
    expect(shownCopy(copy, true, own as never)).toEqual({ analyses: ['own'], people: 2 });
    expect(shownCopy(copy, false, own as never)).toBe(copy);
  });
});
