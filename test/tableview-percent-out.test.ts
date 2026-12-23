// A column as a percentage in the Excel file, on a form and in a saved view.
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { analysisBook } from '../src/main/excelAnalysis';
import { colById, runTable, type TableDef } from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { sameTable } from '../src/renderer/pages/tableview/model/edit';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { chartOf } from '../src/renderer/pages/tableview/model/chart';
import { outSheet } from '../src/renderer/pages/tableview/model/out';
import { fakeState } from './fixtures';

const DAY = '2026-12-22';
const state = fakeState(20);
const moment = { today: DAY, now: 600 };
const def = (show: 'pct' | 'both'): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  period: { k: 'today' },
  cols: ['str.total', 'str.present'],
  pct: { 'str.present': { show, of: 'row' } },
});

async function book(d: TableDef) {
  const answer = runTable(state, d, moment);
  if (!answer.ok) throw new Error(answer.error);
  const cols = d.cols.map((c) => colById(state, c)!);
  const sheet = outSheet({ title: 'Δοκιμή', state, def: d, answer, moment, grid: gridOf(d, answer, cols), cols }, true);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await analysisBook('Δοκιμή', [sheet], DAY, state)).data as unknown as ArrayBuffer);
  return wb;
}
const texts = (ws: ExcelJS.Worksheet) => {
  const all: string[] = [];
  ws.eachRow((r) => r.eachCell((c) => all.push(String(c.value))));
  return all;
};

describe('the Excel file', () => {
  it('has the number and its percentage in two columns of numbers', async () => {
    const wb = await book(def('both'));
    const ws = wb.worksheets[0];
    expect(texts(ws)).toContain('ΠΟΣΟΣΤΟ ΠΑΡΟΝΤΩΝ');
    const formats: string[] = [];
    ws.eachRow((r) =>
      r.eachCell((c) => {
        if (typeof c.value === 'number' && c.numFmt?.includes('%')) formats.push(c.numFmt);
      }),
    );
    expect(formats.length).toBeGreaterThan(0);
    expect(texts(wb.worksheets[1]).some((t) => t.includes('ΤΟ ΠΟΣΟΣΤΟ ΕΙΝΑΙ ΑΠΟ'))).toBe(true);
  });
  it('has one column when only the percentage is shown', async () => {
    const all = texts((await book(def('pct'))).worksheets[0]);
    expect(all).toContain('ΠΟΣΟΣΤΟ ΠΑΡΟΝΤΩΝ');
    expect(all).not.toContain('ΠΑΡΟΝΤΕΣ');
  });
});

describe('a form and a saved view', () => {
  it('a form gets the two columns with their heads', () => {
    const d = def('both');
    const g = paperGrid(state, d, moment);
    expect(JSON.stringify(g)).toContain('Ποσοστό παρόντων');
    expect(JSON.stringify(paperGrid(state, { ...d, pct: undefined }, moment))).not.toContain('%');
  });
  it('a percentage makes the table «changed»; an empty list of them does not', () => {
    const d = def('both');
    const plain = { ...d, pct: undefined };
    expect(sameTable(d, plain)).toBe(false);
    expect(sameTable({ ...plain, pct: {} }, plain)).toBe(true);
  });
});

describe('the chart', () => {
  it('draws a column shown only as percentage as percentages, and the number when both show', () => {
    const chart = (d: TableDef) => {
      const answer = runTable(state, d, moment);
      if (!answer.ok) throw new Error(answer.error);
      const cols = d.cols.map((c) => colById(state, c)!);
      const look = { type: 'bars' as const, cols: [{ id: 'str.present', slot: 0 }] };
      return JSON.stringify(chartOf(d, answer, gridOf(d, answer, cols), cols, look, ''));
    };
    expect(chart(def('pct'))).toContain('%');
    expect(chart(def('both'))).not.toContain('%');
  });
});
