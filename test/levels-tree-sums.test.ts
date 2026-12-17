// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L5.4: sums of sums: the tree lines (core), the rows of «Σήμερα · Όλη η …», the paper, the clashes and the facts round.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { asmClashes, subtreeOf, treeLines, unitSumStale, unitSumTable, type BelowOffice, type ChildOffice, type OfficeRow, type OrgFile, type UnitSumLine } from '../src/core/org';
import type { Person } from '../src/core/model/person';
import type { OrgRowLine } from '../src/shared/ipc/org';
import { officeRowsOf } from '../src/main/shared/db/mirror';
import { staleFacts } from '../src/main/shared/facts';
import { lateNote, lateOffices, shownRows, unitRows, unitTotal } from '../src/renderer/pages/unit-today';
import { UnitToday } from '../src/renderer/pages/unit-today/ui/UnitToday';
import { fixNote, isDirect, seeId } from '../src/renderer/pages/exchange/model/clashes';
import { emptyState } from '../src/core/model/state';
import { OrgCtx, ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const D = '2026-12-09';
const row = (total: number): OfficeRow => ({ total, apo: 1, kol: 2, avail: total - 3, guardsN: 4 });
const kid = (id: string, name: string, level: 'company' | 'unit' = 'company', last?: string): ChildOffice => ({ id, level, name, ...(last ? { last: { at: last, file: id + '.gil' } } : {}) });
const low = (id: string, name: string, up: string, via: string, last?: string, tier?: number): BelowOffice => ({ ...kid(id, name, 'company', last), ...(tier ? { tier } : {}), up, via });
const NEW = D + 'T08:00:00';
const OLD = '2026-12-05T10:00:00';
const rows: Record<string, OfficeRow | null> = { u1: row(10), u2: row(20), c1: row(30), c2: null, c3: row(40), d1: row(50) };
const rowOf = (id: string) => rows[id] ?? null;
// brigade > u1 (> c1 (> d1), c2), u2 (> c3); one orphan whose parent is unknown
const brigade = {
  children: [kid('u1', '1η Μονάδα', 'unit', NEW), kid('u2', '2η Μονάδα', 'unit', NEW)],
  below: [low('c1', '1ος Λόχος', 'u1', 'u1', NEW), low('c2', '2ος Λόχος', 'u1', 'u1'), low('c3', '3ος Λόχος', 'u2', 'u2'), low('d1', '2η Διμοιρία', 'c1', 'u1', OLD, 20), low('zz', 'Ορφανό', 'nobody', 'u1')],
};

describe('treeLines and subtreeOf', () => {
  it('a company alone has no lines', () => expect(treeLines({ children: [] }, rowOf)).toEqual([]));
  it('a unit whose companies have nothing below: row is own, no sub, nothing missing', () => {
    const l = treeLines({ children: [kid('c1', 'A'), kid('c3', 'B')] }, rowOf);
    expect(l.map((x) => [x.office.id, x.row, x.own, x.sub, x.missing])).toEqual([['c1', row(30), row(30), [], []], ['c3', row(40), row(40), [], []]]);
  });
  it('sums the whole subtree and keeps each own row', () => {
    const [u1, u2] = treeLines(brigade, rowOf);
    expect(u1.own).toEqual(row(10));
    expect(u1.row).toEqual({ total: 10 + 30 + 50, apo: 3, kol: 6, avail: 90 - 9, guardsN: 12 });
    expect(u1.sub.map((s) => s.office.id)).toEqual(['c1', 'c2']);
    expect(u1.sub[0].row?.total).toBe(80);
    expect(u1.sub[0].sub[0].office.id).toBe('d1');
    expect(u2.row).toEqual({ total: 60, apo: 2, kol: 4, avail: 54, guardsN: 8 });
  });
  it('names a missing copy deep down and adds nothing for it', () => {
    const [u1, u2] = treeLines(brigade, rowOf);
    expect(u1.missing).toEqual(['2ος Λόχος']);
    expect(u2.missing).toEqual([]);
    expect(treeLines({ children: [kid('x', 'Χ')] }, () => null)[0]).toMatchObject({ row: null, own: null, missing: ['Χ'] });
  });
  it('ignores an entry whose up is unknown and cuts a loop, never throws', () => {
    expect(subtreeOf(brigade, 'u1').map((b) => b.id)).toEqual(['c1', 'c2', 'd1']);
    expect(subtreeOf(brigade, 'u2').map((b) => b.id)).toEqual(['c3']);
    const loop = { children: [kid('a', 'A')], below: [low('b', 'B', 'c', 'a'), low('c', 'C', 'b', 'a')] };
    expect(subtreeOf(loop, 'a')).toEqual([]);
    expect(treeLines(loop, rowOf)[0].sub).toEqual([]);
    expect(subtreeOf({}, 'a')).toEqual([]);
  });
});

const line = (office: ChildOffice, r: OfficeRow | null, last: string | undefined, sub?: OrgRowLine[], own?: OfficeRow | null): OrgRowLine => ({
  office, row: r, ...(last ? { last: { at: last, file: 'f' } } : {}), fresh: !last ? { ok: false, late: -1 } : last > D ? { ok: true } : { ok: false, late: 4 },
  ...(sub ? { sub, own } : {}),
});
const d1 = line(low('d1', '2η Διμοιρία', 'c1', 'u1', undefined, 20), row(50), OLD);
const c1 = line(kid('c1', '1ος Λόχος'), { ...row(80) }, NEW, [d1], row(30));
const u1 = line(kid('u1', '1η Μονάδα', 'unit'), row(90), NEW, [c1, line(kid('c2', '2ος Λόχος'), null, undefined)], row(10));
const u2 = line(kid('u2', '2η Μονάδα', 'unit'), row(20), NEW);
const lines = [u1, u2];

describe('the rows of «Σήμερα · Όλη η …»', () => {
  it('keeps a line with no offices below exactly as before and nests the others', () => {
    const r = unitRows(lines);
    expect('sub' in r[1]).toBe(false);
    expect(r[0].sub?.map((s) => s.id)).toEqual(['c1', 'c2']);
    expect(r[0].sub?.[0].sub?.[0].row).toEqual(row(50));
    expect(unitTotal(r)).toEqual({ total: 110, apo: 2, kol: 4, avail: 104, guardsN: 8 });
  });
  it('draws the offices below a row only when it is open, indented by depth', () => {
    const r = unitRows(lines);
    expect(shownRows(r, new Set()).map((s) => s.row.id)).toEqual(['u1', 'u2']);
    expect(shownRows(r, new Set(['u1'])).map((s) => [s.row.id, s.depth])).toEqual([['u1', 0], ['c1', 1], ['c2', 1], ['u2', 0]]);
    expect(shownRows(r, new Set(['u1', 'c1'])).map((s) => s.row.id)).toEqual(['u1', 'c1', 'd1', 'c2', 'u2']);
  });
  it('names a late office at any depth with the office it is under', () => {
    const late = lateOffices(lines);
    expect(late.map((l) => l.office.id)).toEqual(['d1']);
    const n = lateNote(late, lines)!;
    expect(n.title).toBe('Η 2η Διμοιρία (1ος Λόχος) δεν έστειλε πακέτο από 05/12. Τα νούμερά της είναι της 05/12.');
    expect(n.one).toBeNull();
    const many = lateNote([d1, { ...u2, last: { at: OLD, file: 'f' }, fresh: { ok: false, late: 4 } }], lines)!;
    expect(many.title).toContain('2η Διμοιρία (1ος Λόχος) (από 05/12), 2η Μονάδα (από 05/12)');
    const direct = lateNote([{ ...u2, last: { at: OLD, file: 'f' }, fresh: { ok: false, late: 4 } }], lines)!;
    expect(direct.one?.office.id).toBe('u2');
    expect(direct.title).toBe('Η 2η Μονάδα δεν έστειλε πακέτο από 05/12. Τα νούμερά της είναι της 05/12.');
  });
});

async function mount(el: React.ReactElement, rowsOut: OrgRowLine[]) {
  Object.assign(window, { api: { orgRows: async () => ({ ok: true, rows: rowsOut }) } });
  const org: OrgFile = { self: { id: 'b', level: 'brigade', name: 'Ταξιαρχία' }, children: [u1.office, u2.office], remindDays: 1 };
  const store = { state: emptyState(), today: D, tomorrow: '2026-12-10', run: async () => emptyState(), boot: {}, audit: [] } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => {
    root!.render(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(ScopeCtx.Provider, { value: { office: null, all: [], loading: false, setScope() {}, notice: null, closeNotice() {} } as unknown as ScopeValue }, React.createElement(OrgCtx.Provider, { value: { org, setOrg() {}, sentAt: undefined, reload: async () => {} } }, el))));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
}
const names = () => [...document.querySelectorAll('.ut__table tbody th')].map((t) => t.textContent?.replace(/[▸▾]/g, '').trim());
const click = async (label: string) => { const b = document.querySelector(`button[aria-label^="${label}"]`) as HTMLButtonElement; expect(b, label).toBeTruthy(); await act(async () => { b.click(); }); };

describe('the screen', () => {
  it('opens and closes the offices one step down with ▸ / ▾, and has no «Άνοιξε ›» on them', async () => {
    await mount(React.createElement(UnitToday), lines);
    expect(names()).toEqual(['1η Μονάδα', '2η Μονάδα']);
    expect(document.querySelectorAll('.ut__tw')).toHaveLength(1);
    await click('Άνοιξε τα γραφεία κάτω από 1η Μονάδα');
    expect(names()).toEqual(['1η Μονάδα', '1ος Λόχος', '2ος Λόχος', '2η Μονάδα']);
    expect([...document.querySelectorAll('.ut__table tbody tr')].map((r) => [...r.querySelectorAll('button')].some((b) => b.textContent?.includes('Άνοιξε ›')))).toEqual([true, false, false, true]);
    await click('Άνοιξε τα γραφεία κάτω από 1ος Λόχος');
    expect(names()).toContain('2η Διμοιρία');
    await click('Κλείσε τα γραφεία κάτω από 1η Μονάδα');
    expect(names()).toEqual(['1η Μονάδα', '2η Μονάδα']);
    expect(document.body.textContent).toContain('Η 2η Διμοιρία (1ος Λόχος) δεν έστειλε πακέτο');
    expect(document.querySelector('tfoot')?.textContent).toContain('110');
  });
});

describe('the paper', () => {
  const lineOf = (l: OrgRowLine): UnitSumLine => ({ office: l.office, row: l.row, last: l.last, ...(l.sub ? { own: l.own, sub: l.sub.map(lineOf) } : {}) });
  const sum = lines.map(lineOf);
  it('keeps one row per direct child with the subtree sum, and the total is the sum of those rows', () => {
    const t = unitSumTable(sum, D);
    expect(t.rows).toHaveLength(2);
    expect(t.rows[0].cells.slice(2, 4)).toEqual([90, 1]);
    expect(t.total).toEqual(['', 'ΣΥΝΟΛΟ', 110, 2, 4, 104, 8, '']);
  });
  it('names a late office at any depth, with its parent, and nothing for an office with no copy', () => {
    expect(unitSumStale(sum, D)).toEqual(['Για την 2η Διμοιρία (1ος Λόχος) τα νούμερα είναι της 05/12.']);
  });
  it('a line with no sub reads as before', () => {
    expect(unitSumStale([{ office: kid('c', '3ος Λόχος'), row: row(1), last: { at: OLD, file: 'f' } }], D)).toEqual(['Για τον 3ο Λόχο τα νούμερα είναι της 05/12.']);
  });
});

describe('the clashes', () => {
  const man = (id: number): Person => ({ id, last: 'Α', first: 'Β', asm: '777', active: true } as Person);
  it('marks an office below a child with the direct child, and gives it no order button', () => {
    const [c] = asmClashes([{ id: 'c1', name: '1ος Λόχος', people: [man(1)] }, { id: 'd1', name: '2η Διμοιρία', people: [man(2)], via: { id: 'c1', name: '1ος Λόχος' } }], D);
    const [a, b] = c.rows;
    expect([isDirect(a), isDirect(b)]).toEqual([true, false]);
    expect('viaId' in a).toBe(false);
    expect(fixNote(b)).toBe('Το διορθώνει «1ος Λόχος»');
    expect([seeId(a), seeId(b)]).toEqual(['c1', 'c1']);
  });
});

describe('main: rows and facts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-l54-'));
  it('with no office below the lines are the plain lines; with offices below they nest (no copy = no numbers)', async () => {
    const plain = await officeRowsOf(dir, 'x.wasm', brigade.children, D, 1);
    expect(plain.map((l) => Object.keys(l).sort())).toEqual([['fresh', 'last', 'office', 'row'], ['fresh', 'last', 'office', 'row']]);
    const nested = await officeRowsOf(dir, 'x.wasm', brigade.children, D, 1, brigade.below);
    expect(nested[0].sub?.map((s) => s.office.id)).toEqual(['c1', 'c2']);
    expect(nested[0].sub?.[0].sub?.[0].office.id).toBe('d1');
    expect(nested[0].row).toBeNull();
    expect(nested[1].sub?.map((s) => s.office.id)).toEqual(['c3']);
  });
  it('the facts round reads the copies of the children AND of the offices below', () => {
    fs.mkdirSync(path.join(dir, 'orgs', 'd1'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'orgs', 'd1', 'ilh.db'), 'x');
    expect(staleFacts(dir, brigade.children, D)).toEqual([]);
    expect(staleFacts(dir, [...brigade.children, ...brigade.below], D)).toEqual(['d1']);
  });
});
