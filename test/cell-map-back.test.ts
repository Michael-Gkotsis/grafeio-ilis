// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 5γ: η πίσω σελίδα της ΗΚΑΙ με χάρτη. Το κελί `back` (ενότητα μεταβολών με ένα ή πολλά κελιά, μονό στοιχείο), οι προτάσεις από τις λέξεις
// του φύλλου, η εξαγωγή (γραμμές που διπλώνουν, μεταβολές που δεν χωρούν, στοιχεία χωρίς κελί, «δεν μπαίνει»), παλιός χάρτης χωρίς κελιά της πίσω σελίδας,
// και η οθόνη: «Πίσω σελίδα» στη σύνοψη και στο πλαίσιο του κελιού, «Άλλο φύλλο του αρχείου», αποθήκευση με τα κελιά του άλλου φύλλου. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk6 } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, hkModelOf, mapTry, sideModelOf } from '../src/main/cellMapModel';
import { backLines, backOnes } from '../src/main/shared/forms/cellBack';
import { fillHkai } from '../src/main/exports';
import { previewOf } from '../src/main/features/print/formPreview';
import { askHeads, COL_SKIP, crossCells, crossSlots, hkCover, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { HK_DRAFT0, hkPrune, skipLabels } from '../src/core/excel-in/cellMapHkDraft';
import { cellMapsOf, mapValues, type CellMap, type MapHead, type MapSlot } from '../src/core/excel-in/cellMap';
import { slotLabel, type MapModel, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { BACK_SKIP, backMissing, backOff, backOld, backSkipped, backSlots, backSums } from '../src/core/excel-in/cellMapBack';
import type { AppState } from '../src/core/model/state';
import { HkMapBody, HkMapDialog, type HkBodyProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-10-27'; const BACK = 'ΠΙΣΩ ΟΨΗ'; let seq = 0; const ctx: Ctx = { today: D, newId: () => 'b' + ++seq };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmapback-'));
const fileOf = (buf: Buffer, name = 'hkai.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const thin = { style: 'thin' as const }; const box = (ws: ExcelJS.Worksheet, r: number, c: number) => { ws.getCell(r, c).border = { top: thin, left: thin, right: thin, bottom: thin }; };
const SECS: [string, number][] = [['ΕΓΓΡΑΦΕΣ', 2], ['ΔΙΑΓΡΑΦΕΣ', 2], ['ΑΔΕΙΕΣ', 3], ['ΠΟΙΝΕΣ', 3], ['ΑΙΤΗΣΕΙΣ', 2], ['ΛΟΙΠΑ', 2]];
// HK6 με ένα ακόμα φύλλο «ΠΙΣΩ ΟΨΗ»: έξι ενότητες με γραμμές κάτω από την ετικέτα τους (στήλη A), όργανα υπηρεσίας και φρουρές στη στήλη C / D
async function backBook(seed: number): Promise<{ buf: Buffer; front: string }> {
  const t = await hk6(seed); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(t.buf as unknown as ArrayBuffer); const ws = wb.addWorksheet(BACK); ws.getColumn(1).width = 100; ws.getColumn(3).width = 40;
  ws.getCell('A1').value = 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ ΗΜΕΡΑΣ';
  let r = 2; for (const [text, n] of SECS) { ws.getCell(r, 1).value = text; ws.getCell(r, 1).font = { bold: true }; for (let i = 1; i <= n; i++) box(ws, r + i, 1); r += n + 1; }
  ws.getCell('A24').value = 'Ο ΔΙΟΙΚΗΤΗΣ';
  ws.getCell('C2').value = 'Αξιωματικοί:'; box(ws, 3, 3); ws.getCell('C5').value = 'Υπαξιωματικοί:'; box(ws, 6, 3); box(ws, 7, 3);
  ws.getCell('D9').value = 'ΣΤΡΑΤΙΩΤΕΣ'; ws.getCell('C10').value = 'ΝΥΚΤΟΦΡΟΥΡΕΣ'; ws.getCell('C11').value = '24ΩΡΕΣ'; box(ws, 10, 4); box(ws, 11, 4);
  return { buf: Buffer.from(await wb.xlsx.writeBuffer()), front: t.front };
}
// μέρα με μεταβολές: 2 εγγραφές, 5 άδειες (4 εδώ και 1 της γεννήτριας), 1 ποινή (της γεννήτριας), 1 γραμμή στα λοιπά· Λ/Υ, Δ/Υ και φρουρές από τη γεννήτρια
function backState(): AppState {
  const s0 = genHkState(2, { nofixed: true, plainRanks: true });
  const free = s0.people.filter(p => p.active && !s0.statuses.some(x => x.pid === p.id && x.from <= D && D <= x.to)).slice(0, 6);
  return { ...s0, statuses: [...s0.statuses, ...free.slice(0, 4).map((p, i) => ({ id: 'lv' + i, pid: p.id, type: 'LEAVE', from: D, to: '2026-11-0' + (2 + i) }) as AppState['statuses'][number])],
    people: s0.people.map(p => (p.id === free[4].id || p.id === free[5].id ? { ...p, inOn: D } : p)), hkaiManual: { ...(s0.hkaiManual || {}), [D]: { ...(s0.hkaiManual?.[D] || {}), lv: true, text: { loi: 'ΕΠΙΘΕΩΡΗΣΗ ΟΠΛΙΣΜΟΥ' } } } } as AppState;
}
// το κείμενο κάθε κελιού ενός φύλλου (τύπος: «=…»· κείμενο με κομμάτια: ενωμένο)
async function cells(buf: Buffer, sheet: string): Promise<Map<string, string>> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); const out = new Map<string, string>();
  wb.getWorksheet(sheet)!.eachRow(row => row.eachCell(c => { const v = c.value as unknown; if (v == null || v === '') return;
    out.set(c.address, typeof v === 'object' && v && 'formula' in v ? '=' + (v as { formula: string }).formula : typeof v === 'object' && v && 'richText' in v ? (v as { richText: { text: string }[] }).richText.map(x => x.text).join('') : String(v)); }));
  return out;
}
// ο πλήρης χάρτης της μπροστινής σελίδας (ό,τι διαβάζει η εφαρμογή δεκτό, οι δύο δικές στήλες «δεν μετριέται», οι υπόλοιπες καταστάσεις «δεν μπαίνουν») + extra
async function setup() {
  const { buf, front } = await backBook(2); const s = backState(); const f = fileOf(buf); const { model } = await hkModelOf(f, s); const sh = sheetOf(model);
  const heads: MapHead[] = [...(model.heads || []), ...askHeads(model.heads || [], sh).map((a): MapHead => ({ ref: a.ref, t: 'skip' }))];
  const frontSlots = crossSlots(crossCells(heads, sh)); const skip = hkCover(s.settings, frontSlots, []).cols.map(x => COL_SKIP + x.key);
  const side = await sideModelOf(f, s, 'sven', BACK, 'hkai');
  const mapOf = (back: MapSlot[], more: string[] = []): CellMap => draftMap({ kind: 'hkai', sheet: model.sheet, phase: model.phase, slots: [...frontSlots, ...back], skip: [...skip, ...more], heads, done: true }, model.hash, { id: 'mb', name: model.name, done: true });
  const fill = async (m: CellMap, day = D) => fillHkai(buf, apply(s, { t: 'setCellMap', map: m, text: 'x' }, ctx).state, day, { front });
  return { buf, front, s, f, model, sh, heads, frontSlots, skip, side, mapOf, fill, sideProps: side.model.props.map((x): MapSlot => ({ ...x, sheet: BACK })) };
}

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('πίσω σελίδα της ΗΚΑΙ στον χάρτη: το κελί', () => {
  const base = { id: 'm', kind: 'hkai' as const, name: 'x', sheet: 'Φ', hash: 'h', done: true };
  it('διαβάζεται από τις ρυθμίσεις· στοιχείο που δεν υπάρχει = ο χάρτης δεν χρησιμοποιείται· το mapValues δεν του δίνει τιμή', () => {
    const ok: MapSlot[] = [{ ref: 'A3', t: 'back', item: 'leaves', i: 0 }, { ref: 'C6', sheet: BACK, t: 'back', item: 'lyN', i: 0 }, { ref: 'A1', t: 'text', text: 'Χ {date}' }];
    expect(cellMapsOf({ cellMaps: [{ ...base, slots: ok }] })[0].slots).toEqual(ok);
    for (const bad of [{ ref: 'A3', t: 'back', item: 'kati', i: 0 }, { ref: 'A3', t: 'back', item: 'leaves', i: -1 }, { ref: 'A3', t: 'back', item: 'leaves' }]) expect(cellMapsOf({ cellMaps: [{ ...base, slots: [bad] }] as unknown as CellMap[] })).toEqual([]);
    expect(mapValues(backState(), D, { ...base, slots: ok }).map(v => v.ref)).toEqual(['A1']);
  });
  it('ενότητα: τα κελιά συνεχίζουν από πάνω προς τα κάτω· μονό στοιχείο: ένα κελί, το παλιό του φεύγει (και με την άλλη μορφή του)· τι λείπει, «δεν μπαίνει», ετικέτες', () => {
    const a = backSlots([], ['A5', 'A3', 'A4'], 'leaves'); expect(a.map(x => x.ref + (x as { i: number }).i)).toEqual(['A30', 'A41', 'A52']);
    expect(backSlots(a, ['A6', 'A7'], 'leaves').map(x => (x as { i: number }).i)).toEqual([3, 4]); expect(backSlots(a, ['A3', 'A4'], 'leaves').map(x => (x as { i: number }).i)).toEqual([3, 4]);
    expect(backSlots(a, ['B2', 'B1'], 'ly')).toEqual([{ ref: 'B1', t: 'back', item: 'ly', i: 0 }]);
    const ly: MapSlot = { ref: 'C6', sheet: BACK, t: 'back', item: 'ly', i: 0 }; const all = [...a, ly];
    expect(backOld(all, [{ ref: 'B1', t: 'back', item: 'lyN', i: 0 }])).toEqual([ly]); expect(backOld(all, [ly])).toEqual([]); expect(backOld(all, backSlots(all, ['A9'], 'leaves'))).toEqual([]);
    expect(backSums(all)).toEqual([{ item: 'leaves', label: '3. Άδειες', cells: 3 }, { item: 'ly', label: 'Λ/Υ: βαθμός και όνομα (με το «Λ/Υ:» μπροστά)', cells: 1 }]);
    const miss = backMissing(all, [BACK_SKIP + 'enroll', BACK_SKIP + 'night']); expect(miss).not.toContain('leaves'); expect(miss).not.toContain('ly'); expect(miss).not.toContain('lyN'); expect(miss).not.toContain('enroll'); expect(miss).toContain('delete'); expect(miss).toContain('dy'); expect(miss).not.toContain('dyN');
    expect([...backSkipped(['row:x', BACK_SKIP + 'enroll', BACK_SKIP + 'kati'])]).toEqual(['enroll']);
    expect(slotLabel(a[1], [], all)).toBe('Πίσω σελίδα: 3. Άδειες · γραμμή 2'); expect(slotLabel(ly, [], all)).toBe('Πίσω σελίδα: Λ/Υ: βαθμός και όνομα (με το «Λ/Υ:» μπροστά)');
    const st = backState().settings; expect(skipLabels([BACK_SKIP + 'night'], st)).toEqual(['Νυκτοφρουρές (πίσω σελίδα)']);
    // η μονάδα έκλεισε τα οχήματα και τις φρουρές στις ρυθμίσεις της ΗΚΑΙ: η οθόνη δεν τα λέει «χωρίς κελί»
    expect(backOff(st)).toEqual([]); expect(backOff({ ...st, hkai: { ...(st.hkai || {}), off: ['veh', 'grd'] } })).toEqual(['night', 'day24', 'vType', 'vProv', 'vKin', 'vMaint', 'vDmg']);
    expect(hkPrune({ ...HK_DRAFT0, skip: [BACK_SKIP + 'night', COL_SKIP + 'den-yparxei'] }, { texts: {}, fx: [] }, st).skip).toEqual([BACK_SKIP + 'night']);   // το «δεν μπαίνει» της πίσω σελίδας μένει
  });
});

describe('πίσω σελίδα της ΗΚΑΙ στον χάρτη: προτάσεις', () => {
  it('φύλλο με τις έξι ενότητες: οι γραμμές κάθε ενότητας (μόνο όσες έχουν πλαίσιο), όργανα υπηρεσίας και φρουρές· η μπροστινή σελίδα δεν παίρνει προτάσεις', async () => {
    const { model, side } = await setup(); const got = side.model.props.map(x => x.ref + ':' + (x.t === 'back' ? x.item + x.i : x.t)).join(' ');
    expect(got).toBe('A3:enroll0 A4:enroll1 A6:delete0 A7:delete1 A9:leaves0 A10:leaves1 A11:leaves2 A13:punish0 A14:punish1 A15:punish2 A17:requests0 A18:requests1 A20:misc0 A21:misc1 C3:off0 C6:ly0 C7:dy0 D10:night0 D11:day240');
    expect(side.model.kind).toBe('hkai'); expect(side.model.side).toBe(true); expect(model.props).toEqual([]);
  });
  it('το έντυπο της εφαρμογής: στην πίσω όψη ένα κελί για κάθε ενότητα, δεξιά από την ετικέτα της· στην μπροστινή καμία ενότητα (δύο λέξεις δεν φτάνουν)', async () => {
    const s = backState(); const f = path.join(process.cwd(), 'templates', 'hkai.xlsx'); const m = await hkModelOf(f, s); expect(m.model.props.filter(x => x.t === 'back' && ['enroll', 'delete'].includes(x.item))).toEqual([]);
    const other = m.model.sheets.find(n => n !== m.model.sheet)!; const side = await sideModelOf(f, s, 'sven', other, 'hkai'); const items = side.model.props.map(x => (x.t === 'back' ? x.item : ''));
    for (const k of ['enroll', 'delete', 'leaves', 'punish', 'requests', 'misc', 'off', 'ly', 'dy', 'night', 'day24']) expect(items.filter(x => x === k), k).toHaveLength(1);
  });
});

describe('πίσω σελίδα της ΗΚΑΙ στον χάρτη: εξαγωγή', () => {
  it('ενότητες με γραμμές: κάθε μεταβολή στις γραμμές της με τον αριθμό της, η μακριά διπλώνει στην επόμενη, όσες δεν χωρούν λέγονται· μονά στοιχεία· τίποτα άλλο δεν αλλάζει', async () => {
    const x = await setup(); const lines = backLines(x.s, D); const ones = backOnes(x.s, D);
    expect([lines.enroll.length, lines.delete.length, lines.leaves.length, lines.punish.length, lines.requests.length, lines.misc.length]).toEqual([2, 0, 5, 1, 0, 1]);
    const r = await x.fill(x.mapOf(x.sideProps)); const got = await cells(r.data, BACK); const was = await cells(x.buf, BACK);
    expect([got.get('A3'), got.get('A4')]).toEqual(lines.enroll); expect(lines.enroll[0]).toMatch(/^1\. /); expect(lines.enroll[1]).toMatch(/^2\. /);
    expect([got.get('A6'), got.get('A7')]).toEqual([undefined, undefined]);
    expect([got.get('A9'), got.get('A10'), got.get('A11')]).toEqual(lines.leaves.slice(0, 3));
    expect(r.warnings.filter(w => /πίσω σελίδας/.test(w))).toEqual(['Στην ενότητα «3. Άδειες» της πίσω σελίδας δεν χωράνε 2 μεταβολές: δεν γράφτηκαν (το έντυπο έχει 3 γραμμές για αυτήν)']);
    const pun = ['A13', 'A14', 'A15'].map(a => got.get(a)).filter(Boolean) as string[]; expect(pun.length).toBeGreaterThan(1); expect(pun.join(' ')).toBe(lines.punish[0]);   // η ποινή δεν χωρά σε μία γραμμή: συνεχίζει στην επόμενη
    expect([got.get('A20'), got.get('A21')]).toEqual(['ΕΠΙΘΕΩΡΗΣΗ ΟΠΛΙΣΜΟΥ', undefined]);
    expect(got.get('C6')).toBe(ones.ly); expect(got.get('C7')).toBe(ones.dy); expect(ones.ly).toMatch(/^Λ\/Υ: /); expect(got.get('D10')).toBe(String(ones.night)); expect(got.get('D11')).toBe(String(ones.day24));
    const mine = new Set(x.sideProps.map(s => s.ref)); for (const k of new Set([...got.keys(), ...was.keys()])) if (!mine.has(k)) expect(got.get(k), k).toBe(was.get(k));
    expect(r.warnings.some(w => /δεν έχει κελί/.test(w) && /πίσω σελίδα/.test(w))).toBe(false);
    // η δοκιμή της οθόνης γράφει τα ίδια
    const tried = await mapTry(x.buf, x.s, { kind: 'hkai', sheet: x.model.sheet, phase: x.model.phase, slots: [...x.frontSlots, ...x.sideProps], skip: x.skip, heads: x.heads, date: D });
    expect(tried.refused).toEqual([]); expect((await cells(tried.data, BACK)).get('A9')).toBe(lines.leaves[0]);
  }, 60000);
  it('ενότητα σε ΕΝΑ κελί: όλες οι γραμμές μέσα του με αναδίπλωση· στοιχεία της μέρας χωρίς κελί λέγονται, εκτός αν «δεν μπαίνουν»', async () => {
    const x = await setup(); const lines = backLines(x.s, D); const one: MapSlot[] = [{ ref: 'A9', sheet: BACK, t: 'back', item: 'leaves', i: 0 }, { ref: 'C6', sheet: BACK, t: 'back', item: 'lyN', i: 0 }];
    const r = await x.fill(x.mapOf(one)); const got = await cells(r.data, BACK); expect(got.get('A9')).toBe(lines.leaves.join('\n')); expect(got.get('C6')).toBe(backOnes(x.s, D).lyN); expect(got.get('C6')).not.toMatch(/^Λ\/Υ/);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(r.data as unknown as ArrayBuffer); expect(wb.getWorksheet(BACK)!.getCell('A9').alignment?.wrapText).toBe(true);
    const w = r.warnings.filter(t => /πίσω σελίδα/.test(t));
    expect(w).toEqual(['Ο χάρτης δεν έχει κελί για «1. Εγγραφές» της πίσω σελίδας: 2 μεταβολές δεν γράφτηκαν', 'Ο χάρτης δεν έχει κελί για «4. Ποινές» της πίσω σελίδας: 1 μεταβολή δεν γράφτηκε', 'Ο χάρτης δεν έχει κελί για «6. Λοιπά» της πίσω σελίδας: 1 μεταβολή δεν γράφτηκε',
      'Ο χάρτης δεν έχει κελί για: Δ/Υ, Νυκτοφρουρές, 24ωρες (πίσω σελίδα). Δεν γράφτηκαν.']);
    const r2 = await x.fill(x.mapOf(one, ['enroll', 'punish', 'dy', 'night', 'day24'].map(k => BACK_SKIP + k)));
    expect(r2.warnings.filter(t => /πίσω σελίδα/.test(t))).toEqual(['Ο χάρτης δεν έχει κελί για «6. Λοιπά» της πίσω σελίδας: 1 μεταβολή δεν γράφτηκε']);
  }, 60000);
  it('παλιός χάρτης χωρίς κελιά της πίσω σελίδας: μία γραμμή, μόνο σε μέρα με μεταβολές· οι αριθμοί της μπροστινής μένουν ίδιοι', async () => {
    const x = await setup(); const r = await x.fill(x.mapOf([])); const w = r.warnings.filter(t => /πίσω σελίδα/.test(t));
    expect(w).toHaveLength(1); expect(w[0]).toMatch(/^Ο χάρτης δεν έχει κελιά για την πίσω σελίδα .*: 9 μεταβολές της μέρας δεν γράφτηκαν\. /);
    expect((await x.fill(x.mapOf([]), '2026-10-20')).warnings.filter(t => /πίσω σελίδα/.test(t))).toEqual([]);
    const full = await x.fill(x.mapOf(x.sideProps)); expect(await cells(full.data, x.front)).toEqual(await cells(r.data, x.front)); expect(await cells(r.data, BACK)).toEqual(await cells(x.buf, BACK));
  }, 60000);
});

describe('πίσω σελίδα της ΗΚΑΙ στον χάρτη: η οθόνη', () => {
  async function screens() {
    const x = await setup(); const pic = async (model: MapModel, buf: Buffer): Promise<MapScreen> => ({ ...model, phases: [], pv: await previewOf({ name: 'hkai.xlsx', data: buf }, undefined, model.sheet) } as MapScreen);
    return { ...x, m: await pic(x.model, x.buf), sm: await pic(x.side.model, x.side.buf) };
  }
  it('η σύνοψη λέει τι λείπει από την πίσω σελίδα· το πλαίσιο ενός κελιού έχει «Πίσω σελίδα»', async () => {
    const { s, m, heads, skip } = await screens(); const all: MapSlot[] = [{ ref: 'C6', sheet: BACK, t: 'back', item: 'ly', i: 0 }];
    const note = { all, props: [], waiting: [], skip: [BACK_SKIP + 'night'], others: true, onAccept() {}, onSkip() {} };
    const base: HkBodyProps = { model: m, st: s.settings, d: { ...HK_DRAFT0, heads, skip }, props: [], tab: 'map', sel: [], zoom: 'fit', date: D, values: {}, trial: null, trialErr: '', busy: false,
      onTab() {}, onSel() {}, onZoom() {}, onDate() {}, setHead() {}, setOwn() {}, back() {}, acceptAll() {}, setSkip() {}, setZero() {}, bk: { all, props: [], put() {}, note } };
    const store: any = { state: s, today: D }; const wrap = (p: HkBodyProps) => renderToString(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapBody as any, p))).replace(/<!-- -->/g, '');
    const a = wrap(base); expect(a).toContain('Πίσω σελίδα'); expect(a).toContain('Λ/Υ: βαθμός και όνομα (με το «Λ/Υ:» μπροστά)</b>: 1 κελί'); expect(a).toMatch(/Χωρίς κελί:<\/b> Εγγραφές, Διαγραφές, Άδειες, Ποινές, Αιτήσεις, Λοιπά, Αξκοί υπηρεσίας, Δ\/Υ, 24ωρες/);
    expect(a).toContain('Αν είναι σε άλλο φύλλο, διάλεξέ το στο «Άλλο φύλλο του αρχείου».'); expect(a).toContain('Δεν τα έχει αυτό το έντυπο');
    const empty = 'A40'; const b = wrap({ ...base, sel: [empty] }); expect(b).toContain('Κελί ' + empty); expect(b).toContain('Πίσω σελίδα'); expect(b).toContain('Αριθμό ατόμων');
    for (const t of [a, b]) expect(t).not.toMatch(/undefined|\[object|NaN/);
  }, 30000);
  it('το παράθυρο: «Άλλο φύλλο του αρχείου», «Δέξου τα 19», ένα κελί με το χέρι (το Δ/Υ χωρίς «Δ/Υ:» παίρνει τη θέση του παλιού), «Δεν τα έχει αυτό το έντυπο», αποθήκευση με τα κελιά του άλλου φύλλου', async () => {
    const { s, m, sm, frontSlots } = await screens(); const saved: MapSaveReq[] = []; const asked: any[] = []; const tried: any[] = [];
    (window as any).api = { mapModel: async (f: string, o: any) => { asked.push([f, o]); return o?.side ? sm : m; }, mapTry: async (_f: string, r: any) => { tried.push(r); return { ok: true, written: 1, refused: [], warnings: [], pv: sm.pv }; }, mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapDialog, { file: 'C:\\x\\hkai.xlsx', onClose: () => {} })))); });
    const tick = async () => { await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); }); }; await tick();
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const sr = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
    const choose = async (sel: string, text: string) => {
      await act(async () => { (document.querySelector(sel) as HTMLElement).click(); });
      const opts = [...document.querySelectorAll('.ui-dd__pop [role="option"]')]; const opt = opts.find(o => o.textContent === text) || opts.find(o => (o.textContent || '').startsWith(text)); if (!opt) throw new Error('δεν υπάρχει η επιλογή «' + text + '»');
      await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); }); await tick();
    };
    const click = async (ref: string) => { await act(async () => { sr().querySelector('td[data-a="' + ref + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    await act(async () => { btn(/^Δέξου τις/)!.click(); });   // οι επικεφαλίδες της μπροστινής
    expect(document.body.textContent).toContain('Πίσω σελίδα'); expect(document.body.textContent).toContain('Χωρίς κελί: Εγγραφές');
    await choose('#cm-side', BACK);
    expect(asked[asked.length - 1]).toEqual(['hkai', { file: 'C:\\x\\hkai.xlsx', sheet: BACK, side: true }]); expect(document.body.textContent).toContain('Βλέπεις το φύλλο «' + BACK + '»');
    expect(document.body.textContent).toContain('Η εφαρμογή διαβάζει 19 κελιά της πίσω σελίδας'); expect(sr().getElementById('tint')!.textContent).toContain('rgba(240,180,0');
    await act(async () => { btn(/^Δέξου τα 19/)!.click(); });
    expect(document.body.textContent).toContain('3. Άδειες: 3 κελιά'); expect(document.body.textContent).not.toContain('Η εφαρμογή διαβάζει'); expect(sr().querySelector('td[data-a="A10"]')!.getAttribute('data-v')).toBe('ΑΔΕΙΕΣ 2');
    // το Δ/Υ χωρίς «Δ/Υ:» σε άλλο κελί: το παλιό κελί του (C7) βγαίνει από τον χάρτη
    await click('C8'); expect(document.body.textContent).toContain('Κελί C8'); await choose('#cm-back', 'Δ/Υ: βαθμός και όνομα');
    await act(async () => { btn(/^Βάλε στο κελί/)!.click(); });
    expect(document.body.textContent).toContain('Χωρίς κελί: Οχήματα: είδος'); await act(async () => { btn(/^Δεν τα έχει αυτό το έντυπο$/)!.click(); }); expect(document.body.textContent).not.toContain('Χωρίς κελί:');
    // η δοκιμή δείχνει το φύλλο που φαίνεται
    await act(async () => { ([...document.body.querySelectorAll('[role=tab]')].find(x => /^2\. Έλεγχος/.test(x.textContent || '')) as HTMLElement).click(); }); await tick();
    expect(tried[tried.length - 1].view).toBe(BACK);
    await act(async () => { btn(/^Αποθήκευση για αργότερα/)!.click(); }); await tick();
    expect(saved).toHaveLength(1); const r = saved[0]; const back = r.slots.filter(x => x.t === 'back');
    expect(back).toHaveLength(19); expect(back.every(x => x.sheet === BACK)).toBe(true); expect(r.slots.filter(x => x.t !== 'back')).toEqual(frontSlots);
    expect(back.find(x => x.t === 'back' && x.item === 'dyN')).toMatchObject({ ref: 'C8' }); expect(back.some(x => x.ref === 'C7')).toBe(false); expect(back.some(x => x.t === 'back' && x.item === 'dy')).toBe(false);
    expect(r.skip.filter(k => k.startsWith(BACK_SKIP)).sort()).toEqual(['accM', 'accP', 'accT', 'vDmg', 'vKin', 'vMaint', 'vProv', 'vType'].map(k => BACK_SKIP + k).sort());
  }, 60000);
});
