// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// L5.5: the office switch as a tree: rows, scope ids, merged lists, the order target of a below office, analyses scopes, «Σήμερα» of `sub:`.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MAX_MERGE, isSub, mergeList, mergeRefusal, officeInTree, scopeList, subOf, rootLines, subRoot, subtreeInOrder, subtreeRows, tooManyToMerge, type BelowOffice, type ChildOffice, type OrgFile } from '../src/core/org';
import { ALL, allScreen, allScreenFor, orderTargetOf, shownScope, subBannerText, subLabel, switchLabel } from '../src/renderer/app/scopeModel';
import { scopeSections } from '../src/renderer/app/ScopeSwitch';
import { orgMock, mockMerged } from '../src/renderer/shared/api/orgMock';
import { OrgCtx, ScopeCtx, StoreCtx, Writable, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { PickOffice, UnitToday, subUnitRows, tooManyText } from '../src/renderer/pages/unit-today';
import { runAnalysis } from '../src/main/shared/db/analysis';
import { emptyState } from '../src/shared/domain';
import type { OrgRowLine } from '../src/shared/ipc/org';
import { INVOKE } from '../src/shared/ipc/contract';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const LAST = { at: '2026-12-09T09:05:00', file: 'a.gil' };
const child = (id: string, name: string, copy = true): ChildOffice => ({ id, level: 'company', name, ...(copy && { last: LAST }) });
const under = (id: string, name: string, up: string, via: string, copy = true): BelowOffice => ({ id, level: 'company', name, up, via, ...(copy && { last: LAST }) });
const flat: OrgFile = { self: { id: 'b', level: 'brigade', name: 'Τ' }, children: [child('c1', '1ος Λόχος'), child('c2', '2ος Λόχος', false)], remindDays: 1 };
// c1 has the offices d1 (under c1), d2 (under d1), d3 (under c1); c2 has none; x loops and y leads nowhere
const tree: OrgFile = {
  ...flat,
  below: [under('d1', 'Διμοιρία Α', 'c1', 'c1'), under('d3', 'Διμοιρία Γ', 'c1', 'c1'), under('d2', 'Διμοιρία Β', 'd1', 'c1'), under('x', 'Χ', 'z', 'c1'), under('z', 'Ζ', 'x', 'c1'), under('y', 'Υ', 'nowhere', 'c1')],
};
const many = (n: number): OrgFile => ({ ...flat, children: [child('c1', '1ος')], below: Array.from({ length: n }, (_, i) => under('b' + i, 'Γ' + i, 'c1', 'c1')) });

describe('a flat tree (no `below`) is as before', () => {
  it('has the same rows in the switch', () => {
    const rows = scopeSections(flat, null, '2026-12-09', () => {})[0].rows;
    expect(rows.map((r) => r.key)).toEqual([ALL, 'own', 'c1', 'c2']);
    expect(rows.map((r) => r.label)).toEqual(['Όλη η Ταξιαρχία', 'Τ (εδώ)', '1ος Λόχος', '2ος Λόχος']);
  });
  it('joins exactly the children, with no limit', () => {
    expect(mergeList(flat)).toBe(flat.children);
    expect(mergeRefusal(flat, Array.from({ length: 30 }, (_, i) => child('k' + i, 'K')))).toBeNull();
    expect(tooManyToMerge(flat, 30)).toBe(false);
    expect(scopeList(flat, 'ALL')).toBe(flat.children);
    expect(allScreenFor('people', false)).toBe(allScreen('people'));
    const r = mockMerged({ ...emptyState(), people: Array.from({ length: 50 }, (_, i) => ({ id: i + 1, last: 'Χ' + i, first: 'Ψ', asm: '1' })) as never });
    expect(r.ok).toBe(true);
    expect(orgMock.orgMerged).toBeTypeOf('function');
  });
  it('keeps the labels and the «Τώρα» mark', () => {
    expect(switchLabel(flat, null, true)).toBe('Όλη η Ταξιαρχία');
    expect(shownScope(null, true)).toBe(ALL);
    expect(shownScope(null, false)).toBeNull();
  });
});

describe('the tree', () => {
  it('lists the offices under a child in tree order and never visits a loop or an orphan', () => {
    expect(subtreeInOrder(tree, 'c1').map((o) => o.id)).toEqual(['d1', 'd2', 'd3']);
    expect(subtreeRows(tree, 'c1').map((r) => r.depth)).toEqual([1, 2, 1]);
    expect(subtreeInOrder(tree, 'c2')).toEqual([]);
    expect(officeInTree(tree, 'd2')?.name).toBe('Διμοιρία Β');
    expect(officeInTree(tree, 'c2')?.name).toBe('2ος Λόχος');
    expect(officeInTree(tree, 'nope')).toBeUndefined();
  });
  it('has rows in order, «└ » by depth, and «· όλο» only for a child with offices under it', () => {
    const rows = scopeSections(tree, subOf('c1'), '2026-12-09', () => {})[0].rows;
    expect(rows.map((r) => r.key)).toEqual([ALL, 'own', 'c1', 'sub:c1', 'd1', 'd2', 'd3', 'c2']);
    expect(rows.map((r) => r.label)).toEqual(['Όλη η Ταξιαρχία', 'Τ (εδώ)', '1ος Λόχος', '1ος Λόχος · όλο', '└ Διμοιρία Α', '└ └ Διμοιρία Β', '└ Διμοιρία Γ', '2ος Λόχος']);
    expect(rows[3].value).toBe('3 γραφεία · Τώρα');
    expect(rows[4].value).toBe('✓ 09/12');
    expect(rows.find((r) => r.key === 'sub:c2')).toBeUndefined();
  });
  it('picks a scope with the right id', () => {
    const set = vi.fn();
    const rows = scopeSections(tree, null, '2026-12-09', set)[0].rows;
    rows.find((r) => r.key === 'sub:c1')!.onClick!();
    rows.find((r) => r.key === 'd2')!.onClick!();
    expect(set.mock.calls).toEqual([['sub:c1'], ['d2']]);
    expect(isSub('sub:c1')).toBe(true);
    expect(isSub('c1')).toBe(false);
    expect(subRoot('sub:c1')).toBe('c1');
  });
  it('labels the button and the banner of `sub:`', () => {
    expect(subLabel(tree, 'c1')).toBe('1ος Λόχος · όλο');
    expect(switchLabel(tree, null, true, 'c1')).toBe('1ος Λόχος · όλο');
    expect(switchLabel(tree, under('d1', 'Διμοιρία Α', 'c1', 'c1'), false)).toBe('Διμοιρία Α');
    expect(shownScope(null, true, 'c1')).toBe('sub:c1');
    expect(subBannerText(tree, 'c1', 4)).toBe('Βλέπεις το γραφείο «1ος Λόχος» μαζί με τα γραφεία κάτω από αυτό (3 γραφεία). Τα στοιχεία κάθε γραφείου είναι του τελευταίου πακέτου του. Ό,τι βλέπεις εδώ δεν αλλάζει.');
  });
});

describe('the merged lists', () => {
  it('has no root = children with their offices, a root = that child and its offices', () => {
    expect(mergeList(tree).map((o) => o.id)).toEqual(['c1', 'd1', 'd2', 'd3', 'c2']);
    expect(mergeList(tree, 'c1').map((o) => o.id)).toEqual(['c1', 'd1', 'd2', 'd3']);
    expect(mergeList(tree, 'nope')).toEqual([]);
  });
  it('refuses more than MAX_MERGE copies only with `below`', () => {
    expect(MAX_MERGE).toBe(9);
    expect(mergeRefusal(many(8), mergeList(many(8)))).toBeNull();
    expect(mergeRefusal(many(9), mergeList(many(9)))).toBe('Είναι 10 γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο.');
    expect(tooManyToMerge(many(9), 10)).toBe(true);
    expect(tooManyToMerge(many(8), 9)).toBe(false);
  });
  it('says the extra sentence, and the merged screens ask for one office when there are too many', () => {
    expect(tooManyText(12, '1ος Λόχος')).toBe('Είναι 12 γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο ή «1ος Λόχος · όλο».');
    expect(tooManyText(12, null)).toBe('Είναι 12 γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο.');
    expect(['people', 'cadre', 'records', 'home', 'analyses'].map((v) => allScreenFor(v, true))).toEqual(['pick', 'pick', 'pick', 'today', 'merged']);
  });
  it('is a channel with an optional root', () => {
    expect(INVOKE.orgMerged.n).toBe(1);
    expect(INVOKE.orgRows.n).toBe(2);
  });
});

describe('a below office is read only', () => {
  it('has no order target, a direct child has', () => {
    expect(orderTargetOf(tree, tree.children[0])).toEqual({ id: 'c1', name: '1ος Λόχος' });
    expect(orderTargetOf(tree, under('d1', 'Διμοιρία Α', 'c1', 'c1'))).toBeUndefined();
    expect(orderTargetOf(null, null)).toBeUndefined();
  });
  it('hides <Writable order> only for a below office', () => {
    const draw = (v: Partial<ScopeValue>) => renderToStaticMarkup(React.createElement(ScopeCtx.Provider, { value: { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {}, ...v } }, React.createElement(Writable as React.ComponentType<{ order?: boolean }>, { order: true }, React.createElement('button', null, 'Νέο'))));
    expect(draw({ office: child('c1', 'Α') })).toContain('Νέο');
    expect(draw({ office: child('d1', 'Β'), below: true })).toBe('');
  });
});

describe('the analyses lists', () => {
  it('ALL is every office, `sub:` is that subtree, a below id is a copy like a child id', async () => {
    expect(scopeList(tree, 'ALL').map((o) => o.id)).toEqual(['c1', 'd1', 'd2', 'd3', 'c2']);
    expect(scopeList(tree, subOf('c1')).map((o) => o.id)).toEqual(['c1', 'd1', 'd2', 'd3']);
    // a `sub:` scope runs as ALL (no copy on disk here: the Greek sentence, not a throw)
    const env = { dir: '/nonexistent', wasm: '', children: scopeList(tree, subOf('c1')) };
    const r = await runAnalysis(subOf('c1'), env, emptyState(), { source: 'people', range: { from: '2026-12-01', to: '2026-12-02' }, by: [], measure: { kind: 'count' } } as never);
    expect(r.ok).toBe(false);
    const one = await runAnalysis('d2', env, emptyState(), { source: 'people', range: { from: '2026-12-01', to: '2026-12-02' }, by: [], measure: { kind: 'count' } } as never);
    expect(one).toEqual({ ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' });
  });
});

describe('«Σήμερα» of `sub:`', () => {
  const lineOf = (o: ChildOffice, total: number): OrgRowLine => ({ office: o, row: { total, apo: 1, kol: 1, avail: total - 2, guardsN: 1 }, last: o.last, fresh: { ok: true } });
  // main gives `rootLines` of the L5.4 tree: the child alone, then its offices one step down with their subtree
  const a: OrgRowLine = { ...lineOf(tree.below![0], 15), own: lineOf(tree.below![0], 10).row, sub: [lineOf(tree.below![2], 5)] };
  const lines = rootLines<OrgRowLine>([{ ...lineOf(tree.children[0], 61), own: lineOf(tree.children[0], 40).row, sub: [a, lineOf(tree.below![1], 6)] }], 'c1');
  it('puts the child alone first, then its offices indented in tree order', () => {
    const rows = subUnitRows(lines, 'c1');
    expect(rows.map((r) => r.name)).toEqual(['1ος Λόχος (μόνο αυτό)', 'Διμοιρία Α', 'Διμοιρία Γ']);
    expect(rows.map((r) => r.row?.total)).toEqual([40, 15, 6]);
    expect(rows[1].sub?.map((r) => r.name)).toEqual(['Διμοιρία Β']);
  });
  it('draws the page with the right call, the rows and no unit buttons', async () => {
    const orgRows = vi.fn(async () => ({ ok: true as const, rows: lines }));
    Object.assign(window, { api: { orgRows } });
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const scope: ScopeValue = { office: null, all: mergeList(tree, 'c1'), root: 'c1', loading: false, setScope() {}, notice: null, closeNotice() {} };
    const store = { state: emptyState(), today: '2026-12-16', tomorrow: '2026-12-17', boot: {} } as unknown as StoreValue;
    await act(async () => { root!.render(React.createElement(OrgCtx.Provider, { value: { org: tree, setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(UnitToday))))); });
    expect(orgRows).toHaveBeenCalledWith('2026-12-16', 'c1');
    const text = document.body.textContent || '';
    expect(text).toContain('Σήμερα · 1ος Λόχος · όλο');
    expect(text).toContain('1ος Λόχος (μόνο αυτό)');
    expect(text).toContain('Διμοιρία Γ');
    expect(text).not.toContain('Συγκεντρωτική δύναμη');
    expect(text).not.toContain('Δυναμολόγιο ανά');
    expect([...document.querySelectorAll('tfoot td')].map((t) => t.textContent).slice(0, 1)).toEqual(['61']);
  });
  it('the panel «Διάλεξε γραφείο» says the extra sentence', async () => {
    const all = mergeList(many(11));
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const scope: ScopeValue = { office: null, all, loading: false, setScope() {}, notice: null, closeNotice() {} };
    const store = { state: emptyState(), today: '2026-12-16', tomorrow: '2026-12-17', boot: {} } as unknown as StoreValue;
    await act(async () => { root!.render(React.createElement(OrgCtx.Provider, { value: { org: many(11), setOrg() {}, sentAt: undefined, reload: async () => {} } }, React.createElement(ScopeCtx.Provider, { value: scope }, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(PickOffice, { name: 'Στρατιώτες', many: true }))))); });
    expect(document.body.textContent).toContain('Είναι 12 γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο ή «1ος · όλο».');
  });
});
