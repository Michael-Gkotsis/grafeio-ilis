// @vitest-environment jsdom
// The lines of a tree of offices on the page: closed at first, «▸» opens them, the dock and the Excel follow.
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { countWords, gridOf } from '../src/renderer/pages/tableview/model/grid';
import { firstLevel, openLines } from '../src/renderer/pages/tableview/model/officeTree';
import { sheetOf } from '../src/renderer/pages/tableview/model/sheet';
import { TableBox } from '../src/renderer/pages/tableview/ui/TableBox';
import { comparableOffices } from '../src/renderer/pages/tableview/model/useTableview';
import { colById, type TableAnswer, type TableDef, type TRow } from '../src/core/tableview';
import { fakeState } from './fixtures';

const def: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' }, bars: ['str.total'] };
const row = (key: string, label: string, n: number, more: Partial<TRow> = {}): TRow => ({
  key,
  label,
  kind: 'row',
  cells: [n],
  ...more,
});
const answer: TableAnswer = {
  ok: true,
  from: '2026-12-10',
  to: '2026-12-10',
  ref: '2026-12-10',
  officeWords: ['μονάδα', 'μονάδες'],
  rows: [
    row('u1', '501 Τάγμα', 30, { opens: true }),
    row('only:u1', 'Μόνο το Τάγμα', 10, { depth: 1, up: 'u1' }),
    row('a', '1ος Λόχος', 20, { depth: 1, up: 'u1', opens: true }),
    row('only:a', 'Μόνο ο Λόχος', 12, { depth: 2, up: 'a' }),
    row('d', '1η Διμοιρία', 8, { depth: 2, up: 'a' }),
    row('u2', '502 Τάγμα', 60),
  ],
  ends: [{ key: 'total', label: 'Σύνολο', cells: [90] }],
  ages: [],
};
const state = fakeState(1);
const full = gridOf(def, answer, [colById(state, 'str.total')!]);
const keys = (open: string[], turned = false) => openLines(full, new Set(open), turned).rows.map((r) => r.key);

describe('the lines of a tree of offices', () => {
  it('are closed at first and open one step at a time', () => {
    expect(keys([])).toEqual(['u1', 'u2']);
    expect(keys(['u1'])).toEqual(['u1', 'only:u1', 'a', 'u2']);
    expect(keys(['u1', 'a'])).toEqual(['u1', 'only:u1', 'a', 'only:a', 'd', 'u2']);
    // an open line under a closed one stays closed with it
    expect(keys(['a'])).toEqual(['u1', 'u2']);
    expect(openLines(full, new Set(['u1'])).rows.map((r) => r.open)).toEqual([true, undefined, false, undefined]);
  });
  it('a turned table and the chart have the first level only, with no «▸»', () => {
    expect(keys(['u1'], true)).toEqual(['u1', 'u2']);
    expect(firstLevel(full).rows.map((r) => [r.key, r.opens])).toEqual([
      ['u1', undefined],
      ['u2', undefined],
    ]);
  });
  it('the dock counts the first level, the Excel takes the lines shown and sets them in', () => {
    expect(countWords(def, answer)).toBe('2 μονάδες');
    const sheet = sheetOf('', openLines(full, new Set(['u1', 'a'])), false, '');
    expect(sheet.rows.map((r) => r[0])).toEqual([
      '501 Τάγμα',
      '  Μόνο το Τάγμα',
      '  1ος Λόχος',
      '    Μόνο ο Λόχος',
      '    1η Διμοιρία',
      '502 Τάγμα',
    ]);
    expect(sheetOf('', openLines(full, new Set()), false, '').rows).toHaveLength(2);
  });
  it('the first level sets the full bar', () => {
    expect(full.rows.map((r) => r.cells[0].bar)).toEqual([50, 17, 33, 20, 13, 100]);
  });
  it('the choice of a comparison sets the offices below in, and says whose they are', () => {
    const list = comparableOffices([
      { id: 'u', name: '501 Τάγμα' },
      { id: 'a', name: '1ος Λόχος', up: 'u' },
      { id: 'd', name: '1η Διμοιρία', up: 'a' },
    ]);
    expect(list).toEqual([
      { id: 'u', name: '501 Τάγμα' },
      { id: 'a', name: '1ος Λόχος (501 Τάγμα)', depth: 1 },
      { id: 'd', name: '1η Διμοιρία (1ος Λόχος)', depth: 2 },
    ]);
  });
});

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The table box with the open lines kept as the page keeps them. */
function Box() {
  const [open, setOpen] = useState(new Set<string>());
  const toggle = (key: string) => {
    const next = new Set(open);
    if (!next.delete(key)) next.add(key);
    setOpen(next);
  };
  const none = () => undefined;
  return React.createElement(TableBox, {
    grid: openLines(full, open),
    turned: false,
    viewKey: 'v',
    question: 'q',
    busy: false,
    dim: false,
    label: 't',
    mark: null,
    ticked: null,
    onHead: none,
    onRow: none,
    onTick: none,
    onPlus: none,
    onAddRow: none,
    onNumber: none,
    onOpen: toggle,
  });
}

describe('«▸» in the table', () => {
  it('is a button that says if it is open, and the arrows reach it', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(React.createElement(Box)));
    const rows = () => [...host.querySelectorAll('tbody tr')].map((r) => r.getAttribute('data-key'));
    const twist = () => host.querySelector<HTMLButtonElement>('[data-open="u1"]')!;
    expect(twist().getAttribute('aria-expanded')).toBe('false');
    await act(async () => twist().click());
    expect(twist().getAttribute('aria-expanded')).toBe('true');
    expect(rows()).toEqual(['u1', 'only:u1', 'a', 'u2']);
    // a line under another line has no menu of its own
    expect(host.querySelector('[data-rowhead="a"]')).toBeNull();
    const name = host.querySelector<HTMLElement>('[data-rowhead="u1"]')!;
    await act(async () => {
      name.focus();
      name.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(document.activeElement).toBe(twist());
    await act(async () => twist().click());
    expect(rows()).toEqual(['u1', 'u2']);
    act(() => root.unmount());
    host.remove();
  });
});
