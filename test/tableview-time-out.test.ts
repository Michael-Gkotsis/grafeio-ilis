// The files of a table with time: the Excel has the same columns as the screen, numbers stay numbers, the paper of a
// form says what the page says, and a saved view keeps the split.
import { describe, expect, it } from 'vitest';
import { anaOfTable } from '../src/core/analytics/anaTable';
import { resolveAna } from '../src/core/reports/anaResolve';
import { anaNewForm, anaNewOpts } from '../src/core/reports/anaForm';
import { runTable, type TableDef } from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { viewDef, type SavedView } from '../src/core/tableview/savedView';
import { colOf, sameTable, setRow } from '../src/renderer/pages/tableview/model/edit';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { outSheet } from '../src/renderer/pages/tableview/model/out';
import { sheetOf } from '../src/renderer/pages/tableview/model/sheet';
import { cardTable } from '../src/renderer/pages/tableview/model/todayTable';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const state = world();
const people = sampleViews(false).find((v) => v.id === 'month-duty-people')!.def;
const rooms = sampleViews(false).find((v) => v.id === 'month-duty-rooms')!.def;
const split = (def: TableDef, step: 'day' | 'week' | 'month', col = 'pd.duty'): TableDef => ({
  ...def,
  split: { step, col },
});

function screen(def: TableDef) {
  const answer = runTable(state, def, WHEN);
  if (!answer.ok) throw new Error(answer.error);
  const cols = def.cols.map((id) => colOf(state, def, id)!);
  return { answer, cols, grid: gridOf(def, answer, cols, TODAY) };
}

describe('the Excel of a table with time', () => {
  it('has a total and one column for each step, with numbers as numbers', () => {
    const def = split(people, 'week');
    const { answer, cols, grid } = screen(def);
    const sheet = outSheet({ title: 'Τίτλος', state, def, answer, moment: WHEN, grid, cols }, false);
    const at = sheet.heads.indexOf('Υπηρεσίες');
    expect(at).toBeGreaterThan(0);
    const steps = answer.split!.heads;
    expect(sheet.heads.slice(at + 1, at + 1 + steps.length)).toEqual(
      steps.map((h) => h.label + (h.sub ? ' (' + h.sub + ')' : '')),
    );
    const line = sheet.rows.find((r) => typeof r[at] === 'number' && (r[at] as number) > 0)!;
    const parts = line.slice(at + 1, at + 1 + steps.length) as number[];
    expect(parts.reduce((t, v) => t + v, 0)).toBe(line[at]);
    expect(JSON.stringify(sheet)).toContain('Στήλες ανά εβδομάδα');
    expect(sheet.total).toBeTruthy();
  });

  it('writes the days of a cut week in the row names of a table of weeks', () => {
    const days = sampleViews(false).find((v) => v.id === 'month-days')!.def;
    const { grid } = screen(setRow(state, days, { by: 'day', step: 'week' }));
    const sheet = sheetOf('Τίτλος', grid, false, '');
    expect(sheet.heads[0]).toBe('Εβδομάδα');
    expect(sheet.rows[0][0]).toBe('01/12 (01/12–06/12)');
  });

  it('turns: the steps are lines', () => {
    const def = { ...split(rooms, 'month'), turned: true };
    const { grid } = screen(def);
    const sheet = sheetOf('Τίτλος', grid, true, '');
    expect(sheet.rows.map((r) => r[0])).toContain('Δεκέμβριος');
  });
});

describe('a split column that is also a percentage', () => {
  const def: TableDef = { ...split(rooms, 'month'), pct: { 'pd.duty': { show: 'both', of: 'total' } } };

  it('has the percentage of the whole period once, and the steps stay numbers', () => {
    const { grid, answer } = screen(def);
    const heads = sheetOf('', grid, false, '').heads;
    const at = heads.indexOf('Υπηρεσίες');
    expect(heads.slice(at, at + 2 + answer.split!.heads.length)).toEqual([
      'Υπηρεσίες',
      'Υπηρεσίες %',
      ...answer.split!.heads.map((h) => h.label),
    ]);
    expect(paperGrid(state, def, WHEN).heads).toEqual(heads);
  });
});

describe('the paper of a form', () => {
  it('says what the page says', () => {
    const def = split(rooms, 'week');
    const { grid } = screen(def);
    const page = sheetOf('Τίτλος', grid, false, '');
    const paper = paperGrid(state, def, WHEN);
    expect(paper.heads).toHaveLength(page.heads.length);
    const line = paper.rows.find((r) => r[0].startsWith('Θ1'))!;
    const same = page.rows.find((r) => String(r[0]).startsWith('Θ1'))!;
    // the paper has the text of the cell, the Excel its number (a ratio with all its decimals)
    line.slice(1).map((text, i) => expect(Number(text.replace(',', '.'))).toBeCloseTo(Number(same[i + 1]), 0));
  });

  it('writes the headings of the day of the paper, and stays empty when the number of steps changed', () => {
    const def = split(rooms, 'week');
    const { grid } = screen(def);
    const heads = sheetOf('', grid, false, '').heads;
    const ana = anaOfTable(def, 'Ανά εβδομάδα', state, TODAY);
    const form = anaNewForm(ana, 'f1');
    const cols = anaNewOpts(ana, heads).cols.map((c, i) => ({ ...c, c: i + 1 }));
    const at = (paper: string) => resolveAna(state, { ...form, cols: cols as never }, paper, WHEN);
    const now = at(TODAY);
    expect(now.warnings).toEqual([]);
    expect(now.r.cols[3].o?.hNow).toMatch(/^\d\d\/\d\d/);
    // October has another number of weeks than December
    const other = at('2026-10-31');
    if (paperGrid(state, def, { ...WHEN, paper: '2026-10-31' }).heads.length !== heads.length)
      expect(other.warnings.join()).toContain('άλλαξε στήλες');
  });
});

describe('a saved view and the card of «Σήμερα»', () => {
  const def = split(people, 'week');

  it('keeps the split and tells a changed table', () => {
    const saved: SavedView = { id: 'v', name: 'Ανά εβδομάδα', def, at: '2026-12-15', share: 'mine' };
    expect(viewDef(JSON.parse(JSON.stringify(saved)))?.split).toEqual(def.split);
    expect(sameTable(def, def)).toBe(true);
    expect(sameTable(def, people)).toBe(false);
    expect(sameTable(def, split(people, 'month'))).toBe(false);
  });

  it('shows the first columns of a split table in a card', () => {
    const { grid } = screen(def);
    const card = cardTable(grid, def, false);
    expect(card.head).toHaveLength(grid.cols.length);
    expect(card.head).toContain('Υπηρεσίες');
    expect(card.rows.length).toBeGreaterThan(0);
  });
});
