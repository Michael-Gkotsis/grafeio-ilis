// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου (Michael, 4/12): 13 διατάξεις εντύπων άλλων μονάδων που η εφαρμογή δεν έχει δει (tpl-hk-layouts, tpl-sv-layouts).
//   Με σωστό χάρτη: κάθε κελί που χρειάζεται έχει τη σωστή τιμή και κανένα άλλο κελί δεν αλλάζει.
//   Χωρίς χάρτη: η εφαρμογή σταματά και δεν γράφει τίποτα (όχι γράψιμο σε άγνωστο αρχείο).
// Οι σωστές τιμές βγαίνουν από hkaiCounts και guards, όχι από τον κώδικα του χάρτη· οι διατάξεις δεν περνούν από τον κώδικα που ψάχνει πίνακες.
import { noOld } from './support/oldWarn';
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { HK_LAYOUTS, hk6, type HkTpl, type TruthCell } from './tpl-hk-layouts';
import { SV_LAYOUTS, sv1, sv2, type SvTpl } from './tpl-sv-layouts';
import { genHkState } from './hk-gen';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { fillFroura, fillHkai, TemplateError } from '../src/main/exports';
import { UnknownFormError } from '../src/main/shared/forms/unknownForm';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { backEntries } from '../src/main/backFill';
import { DEFAULT_FORMAT } from '../src/core/excel-in/backForm';
import { previewOf } from '../src/main/features/print/formPreview';
import { cellMapsOf, mapText, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { stateWho } from '../src/core/excel-in/listSvc';
import type { Status } from '../src/core/model/status';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import { rankTxt } from '../src/core/people/ranks';
import { hkColLabel } from '../src/core/people/hkRows';
import { hkRowLabel } from '../src/core/model/unit';
import type { ColRule } from '../src/core/excel-in/hkRules';

const D = '2026-10-27', D2 = '2026-11-16';
const SEEDS = [1, 2, 3];
let seq = 0; const ctx: Ctx = { today: D2, newId: () => 'u' + ++seq };
const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
function svState(): AppState {
  let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } };
  return apply(s, { t: 'autofill', date: D2 }, ctx).state;
}
const withMaps = (s: AppState, cellMaps: unknown[]): AppState => ({ ...s, settings: { ...s.settings, cellMaps: cellMaps as CellMap[] } });

// ------------------------------------------------------------------ ο χάρτης από την αλήθεια της διάταξης (ό,τι θα απαντούσε ο χρήστης στην οθόνη)
const colRule = (col: string): ColRule => col === 'placed' ? { t: 'placed' } : col === 'attached' ? { t: 'attached' } : col === 'n' ? { t: 'force' } : { t: 'state', keys: col.split('+') };
const hkMap = (t: HkTpl): CellMap => ({
  id: 'm1', kind: 'hkai', name: t.name, sheet: t.front, hash: tplHash(t.buf), done: true,
  slots: t.truth.filter(x => x.col !== 'EMPTY').map((x): MapSlot => ({ ref: A1(x.r, x.c), t: 'count', row: { keys: x.rows }, col: colRule(x.col) }))
});
const svMap = (t: SvTpl): CellMap => ({
  id: 'm1', kind: 'services', phase: 'spen', name: t.name, sheet: t.sheet, hash: tplHash(t.buf), done: true,
  slots: t.truth.map((x): MapSlot => ({ ref: A1(x.r, x.c), t: 'seat', k: x.k, part: x.part === 'full' ? 'name' : x.part }))
});

// ------------------------------------------------------------------ οι σωστές τιμές, ανεξάρτητα από τον χάρτη
function hkWant(s: AppState, t: TruthCell): number {
  if (t.col === 'EMPTY') return 0;
  const hk = hkaiCounts(s, D); let n = 0;
  for (const r of t.rows) {
    const x = hk.rank[r]; if (!x) continue;
    if (t.col === 'placed') n += x.n - x.attached; else if (t.col === 'attached') n += x.attached; else if (t.col === 'n') n += x.n;
    else for (const k of t.col.split('+')) n += x.c[k] || 0;
  }
  return n;
}
// Τα άτομα της μέρας που το έντυπο δεν έχει κελί να τα μετρήσει (βήμα 3): η εξαγωγή τα λέει. Από το hkaiCounts και την αλήθεια της διάταξης, όχι από τον χάρτη.
// Βήμα 5γ: χάρτης ΗΚΑΙ χωρίς κανένα κελί της πίσω σελίδας = η εξαγωγή λέει πόσες μεταβολές της μέρας δεν γράφτηκαν (το πλήθος από το backEntries, όχι από τον κώδικα του χάρτη)
function hkBackLost(s: AppState): string[] {
  const n = backEntries(s, D, DEFAULT_FORMAT).filter(e => ['enroll', 'delete', 'leaves', 'punish', 'requests', 'misc'].includes(e.sec)).length;
  return n ? ['Ο χάρτης δεν έχει κελιά για την πίσω σελίδα (εγγραφές, διαγραφές, άδειες, ποινές, αιτήσεις, λοιπά): ' + (n === 1 ? '1 μεταβολή της μέρας δεν γράφτηκε' : n + ' μεταβολές της μέρας δεν γράφτηκαν') + '. Για να γράφονται, πες τα κελιά τους στο «Χάρτης…» (Ρυθμίσεις › Αρχεία Excel).'] : [];
}
function hkLost(s: AppState, t: HkTpl): string[] {
  const hk = hkaiCounts(s, D); const cells = t.truth.filter(x => x.col !== 'EMPTY'); const out: string[] = []; const st = new Map<string, number>();
  const ppl = (n: number) => (n === 1 ? '1 άτομο' : n + ' άτομα');
  for (const [r, x] of Object.entries(hk.rank)) {
    const mine = cells.filter(c => c.rows.includes(r));
    if (!mine.length) { if (x.n) out.push('Το πρότυπο δεν έχει κελί για τη γραμμή «' + hkRowLabel(r, s.settings) + '»: ' + ppl(x.n) + (x.n === 1 ? ' δεν μετρήθηκε' : ' δεν μετρήθηκαν')); continue; }
    for (const [k, n] of Object.entries(x.c)) if (n && !mine.some(c => c.col.split('+').includes(k))) st.set(k, (st.get(k) || 0) + n);
  }
  for (const [k, n] of st) out.push('Το πρότυπο δεν έχει κελί για «' + hkColLabel(k, s.settings.lists) + '» στη γραμμή τους: ' + ppl(n) + (n === 1 ? ' δεν φαίνεται' : ' δεν φαίνονται') + ' σε αυτή την κατάσταση');
  return out.sort();
}
function svWant(s: AppState, k: string, part: string): string {
  const pid = (s.guards[D2] || {})[k]; const p = s.people.find(y => y.id === pid); if (!p) return '';
  return (part === 'full' ? fullName(p) : part === 'last' ? p.last : part === 'first' ? p.first : rankTxt(p)).toUpperCase();
}

// ------------------------------------------------------------------ ανάγνωση του αρχείου με ExcelJS (άλλος κώδικας από αυτόν που γράφει)
const text = (v: ExcelJS.CellValue): string => v == null ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' && 'richText' in v ? v.richText.map(x => x.text).join('') : typeof v === 'object' && 'formula' in v ? '=' + v.formula : String(v);
async function cells(buf: Buffer): Promise<Map<string, string>> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const out = new Map<string, string>();
  for (const ws of wb.worksheets) ws.eachRow((row, r) => row.eachCell((c, cc) => { if (c.isMerged && c.master !== c) return; const t = text(c.value); if (t) out.set(ws.name + '|' + A1(r, cc), t); }));
  return out;
}
// Τα κελιά που διαφέρουν ανάμεσα στο πρότυπο και στο αρχείο που βγήκε, εκτός από τα κελιά του χάρτη
async function othersChanged(tpl: Buffer, data: Buffer, mine: Set<string>): Promise<string[]> {
  const a = await cells(tpl), b = await cells(data); const out: string[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) if (!mine.has(k) && a.get(k) !== b.get(k)) out.push(k + ': «' + (a.get(k) || '') + '» → «' + (b.get(k) || '') + '»');
  return out;
}

describe('Χάρτης προτύπου: ΗΚΑΙ άλλης μονάδας, 6 διατάξεις', () => {
  for (const gen of HK_LAYOUTS) for (const seed of SEEDS) {
    it(gen.name + ' σπόρος ' + seed + ': με χάρτη κάθε πλήθος στο κελί του, κανένα άλλο κελί δεν αλλάζει', async () => {
      const t = await gen(seed); const s0 = hkState(seed); const s = withMaps(s0, [hkMap(t)]);
      const r = await fillHkai(t.buf, s, D, { front: t.front });
      // μόνο όσα άτομα το έντυπο δεν έχει κελί να μετρήσει (βήμα 3) και, από το βήμα 5γ, μία γραμμή για τις μεταβολές της μέρας (ο χάρτης δεν έχει κελιά της πίσω σελίδας)· τίποτα άλλο
      expect([...noOld(r.warnings)].sort()).toEqual([...hkLost(s0, t), ...hkBackLost(s0)].sort());
      const got = await cells(r.data); let need = 0;
      for (const x of t.truth) { const want = hkWant(s0, x); if (want) need++; expect(got.get(x.sheet + '|' + A1(x.r, x.c)) || '', t.name + ' ' + A1(x.r, x.c)).toBe(want ? String(want) : ''); }
      expect(need).toBeGreaterThan(3);
      expect(await othersChanged(t.buf, r.data, new Set(t.truth.map(x => x.sheet + '|' + A1(x.r, x.c))))).toEqual([]);
    }, 30000);
  }
  it('χωρίς χάρτη: οι 5 άγνωστες διατάξεις σταματούν, δεν γράφεται τίποτα', async () => {
    for (const gen of HK_LAYOUTS) {
      if (gen === hk6) continue;
      const t = await gen(1);
      // TemplateError: είτε η παλιά στάση «δεν μοιάζει με ΗΚΑΙ» (τίποτα δεν βρέθηκε) είτε η νέα UnknownFormError (βρέθηκε μόνο ένα μέρος)
      await expect(fillHkai(t.buf, hkState(1), D, { front: t.front }), gen.name).rejects.toBeInstanceOf(TemplateError);
    }
  }, 60000);
  it('χωρίς χάρτη: έντυπο με τις λέξεις και τα σύνολα της εφαρμογής (HK6) γεμίζει όπως πριν', async () => {
    for (const seed of SEEDS) {
      const t = await hk6(seed); const s = hkState(seed);
      const got = await cells((await fillHkai(t.buf, s, D, { front: t.front })).data);
      // ο παλιός δρόμος γράφει 0 σε μερικές στήλες: εδώ μετρά ο αριθμός
      for (const x of t.truth) expect(Number(got.get(x.sheet + '|' + A1(x.r, x.c)) || 0), A1(x.r, x.c)).toBe(hkWant(s, x));
    }
  }, 60000);
});

describe('Χάρτης προτύπου: υπηρεσίες άλλης μονάδας, 7 διατάξεις', () => {
  for (const gen of SV_LAYOUTS) for (const seed of SEEDS) {
    it(gen.name + ' σπόρος ' + seed + ': με χάρτη κάθε άτομο στο κελί της θέσης του, κανένα άλλο κελί δεν αλλάζει', async () => {
      const t = await gen(seed); const s0 = svState(); const s = withMaps(s0, [svMap(t)]);
      const r = await fillFroura(t.buf, s, D2, 'spen');
      expect(noOld(r.warnings)).toEqual([]);
      const got = await cells(r.data); let need = 0;
      for (const x of t.truth) { const want = svWant(s0, x.k, x.part); if (want) need++; expect(got.get(t.sheet + '|' + A1(x.r, x.c)) || '', t.name + ' ' + x.k + ' ' + A1(x.r, x.c)).toBe(want); }
      expect(need).toBeGreaterThan(10);
      expect(await othersChanged(t.buf, r.data, new Set(t.truth.map(x => t.sheet + '|' + A1(x.r, x.c))))).toEqual([]);
    }, 30000);
  }
  it('χωρίς χάρτη: και οι 7 διατάξεις σταματούν, δεν γράφεται τίποτα', async () => {
    const s = svState();
    for (const gen of SV_LAYOUTS) { const t = await gen(1); await expect(fillFroura(t.buf, s, D2, 'spen'), gen.name).rejects.toBeInstanceOf(UnknownFormError); }
  }, 60000);
});

describe('Χάρτης προτύπου: πότε ισχύει ο χάρτης', () => {
  it('χάρτης που δεν είναι έτοιμος σταματά την εξαγωγή', async () => {
    const t = await sv2(1); const s = withMaps(svState(), [{ ...svMap(t), done: false }]);
    await expect(fillFroura(t.buf, s, D2, 'spen')).rejects.toThrow(/δεν είναι έτοιμο/);
    await expect(fillFroura(t.buf, s, D2, 'spen')).rejects.toBeInstanceOf(TemplateError);
  });
  it('χάρτης άλλου αρχείου ή άλλης φάσης δεν χρησιμοποιείται', async () => {
    const t = await sv2(1), other = await sv2(2); const s0 = svState();
    await expect(fillFroura(t.buf, withMaps(s0, [svMap(other)]), D2, 'spen')).rejects.toBeInstanceOf(UnknownFormError);
    await expect(fillFroura(t.buf, withMaps(s0, [{ ...svMap(t), phase: 'sven' }]), D2, 'spen')).rejects.toBeInstanceOf(UnknownFormError);
    const h = await hk6(1);
    await expect(fillFroura(t.buf, withMaps(s0, [{ ...hkMap(h), hash: tplHash(t.buf) }]), D2, 'spen')).rejects.toBeInstanceOf(UnknownFormError);
  });
  it('τα έντυπα της εφαρμογής δεν σταματούν και δεν θέλουν χάρτη', async () => {
    const tpl = (f: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', f));
    const s = svState();
    expect((await fillFroura(tpl('froura-spen.xlsx'), s, D2, 'spen')).data.length).toBeGreaterThan(1000);
    expect((await fillFroura(tpl('froura.xlsx'), { ...s, settings: { ...s.settings, phase: 'sven' } }, D2, 'sven')).data.length).toBeGreaterThan(1000);
    expect((await fillHkai(tpl('hkai.xlsx'), hkState(1), D)).data.length).toBeGreaterThan(1000);
  }, 30000);
  it('κελί με τύπο δεν γράφεται και η εξαγωγή το λέει· θέση χωρίς κελί το ίδιο', async () => {
    const t = await hk6(1); const m = hkMap(t); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(t.buf);
    let f = ''; wb.getWorksheet(t.front)!.eachRow((row, r) => row.eachCell((c, cc) => { if (!f && text(c.value).startsWith('=')) f = A1(r, cc); }));
    const s = withMaps(hkState(1), [{ ...m, slots: [...m.slots, { ref: f, t: 'count', row: { keys: ['Στρατιώτες'] }, col: { t: 'force' }, zero: true }] }]);
    const r = await fillHkai(t.buf, s, D, { front: t.front });
    expect(noOld(r.warnings)).toHaveLength(1); expect(noOld(r.warnings)[0]).toContain(f); expect(noOld(r.warnings)[0]).toContain('έχει τύπο');
    expect((await cells(r.data)).get(t.front + '|' + f)).toBe((await cells(t.buf)).get(t.front + '|' + f));

    const v = await sv1(1); const vm = svMap(v); const s2 = withMaps(svState(), [{ ...vm, slots: vm.slots.filter(x => x.t !== 'seat' || x.k !== 'th2') }]);
    const r2 = await fillFroura(v.buf, s2, D2, 'spen');
    expect(noOld(r2.warnings)).toHaveLength(1); expect(noOld(r2.warnings)[0]).toMatch(/δεν έχει κελί στο πρότυπο/);
  }, 30000);
  it('το κελί του χάρτη αλλάζει τιμή: παλιό όνομα φεύγει, άδεια θέση αδειάζει το κελί, το 0 γράφεται μόνο όταν ζητηθεί', async () => {
    const t = await sv2(1); const m = svMap(t); const s0 = svState();
    const first = await fillFroura(t.buf, withMaps(s0, [m]), D2, 'spen');
    // το γεμάτο αρχείο ως πρότυπο (άλλο αρχείο = άλλος χάρτης), με τη μέρα χωρίς υπηρεσίες
    const empty = { ...s0, guards: {} }; const m2 = { ...m, hash: tplHash(first.data) };
    const again = await fillFroura(first.data, withMaps(empty, [m2]), D2, 'spen');
    const got = await cells(again.data);
    for (const x of t.truth) expect(got.get(t.sheet + '|' + A1(x.r, x.c)) || '').toBe('');

    const h = await hk6(1); const hm = hkMap(h); const sh = hkState(1);
    const zeroAt = h.truth.find(x => x.col !== 'EMPTY' && hkWant(sh, x) === 0)!; const ref = A1(zeroAt.r, zeroAt.c);
    const withZero = { ...hm, slots: hm.slots.map(x => x.ref === ref ? { ...x, zero: true } : x) };
    expect((await cells((await fillHkai(h.buf, withMaps(sh, [hm]), D, { front: h.front })).data)).get(h.front + '|' + ref)).toBeUndefined();
    expect((await cells((await fillHkai(h.buf, withMaps(sh, [withZero]), D, { front: h.front })).data)).get(h.front + '|' + ref)).toBe('0');
  }, 30000);
});

describe('Χάρτης προτύπου: η προεπισκόπηση είναι το αρχείο του χάρτη', () => {
  it('δείχνει τα άτομα των θέσεων και αλλάζει όταν αλλάζει το άτομο μιας θέσης', async () => {
    const t = await sv2(1); const s0 = svState(); const s = withMaps(s0, [svMap(t)]);
    const out = await fillFroura(t.buf, s, D2, 'spen'); const pv = await previewOf(out);
    expect(out.sheet).toBe(t.sheet); expect(pv.sheets.map(x => x.name)).toContain(t.sheet);
    const html = pv.sheets.find(x => x.name === t.sheet)!.html; const g = s0.guards[D2];
    const names = [...new Set(t.truth.map(x => x.k))].map(k => s0.people.find(p => p.id === g[k])).filter(Boolean).map(p => fullName(p!).toUpperCase());
    expect(names.length).toBeGreaterThan(10);
    for (const n of names) expect(html).toContain(n);
    // άλλο άτομο στη θέση th1: η σελίδα δείχνει το νέο όνομα και όχι το παλιό
    const before = s0.people.find(p => p.id === g.th1)!; const next = { ...s0.people.find(p => !Object.values(g).includes(p.id))!, last: 'ΚΑΙΝΟΥΡΓΙΟΣ' };
    const s2 = withMaps({ ...s0, people: s0.people.map(p => p.id === next.id ? next : p), guards: { ...s0.guards, [D2]: { ...g, th1: next.id } } }, [svMap(t)]);
    const html2 = (await previewOf(await fillFroura(t.buf, s2, D2, 'spen'))).sheets.find(x => x.name === t.sheet)!.html;
    expect(html).not.toContain('ΚΑΙΝΟΥΡΓΙΟΣ'); expect(html2).toContain(fullName(next).toUpperCase()); expect(html2).not.toContain(fullName(before).toUpperCase());
  }, 30000);
  it('ΗΚΑΙ με χάρτη: η σελίδα έχει το φύλλο του χάρτη', async () => {
    const t = await hk6(1); const out = await fillHkai(t.buf, withMaps(hkState(1), [hkMap(t)]), D, { front: t.front });
    expect(out.sheet).toBe(t.front); expect((await previewOf(out, undefined, out.sheet)).sheets.map(x => x.name)).toEqual([t.front]);
  }, 30000);
});

describe('Χάρτης προτύπου: κείμενα της μέρας και λίστες καταστάσεων', () => {
  const stat = (pid: number, type: Status['type']): Status => ({ id: 's' + pid + type, pid, type, from: D2, to: D2 } as Status);
  it('οι λέξεις του κειμένου γίνονται η μέρα', () => {
    expect(mapText('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}', D2, svState())).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16 ΝΟΕΜΒΡΙΟΥ 2026');
    expect(mapText('{weekday} {date}', D2, svState())).toBe('Δευτέρα 16/11/2026');
    expect(mapText('ΧΩΡΙΣ ΛΕΞΕΙΣ', D2, svState())).toBe('ΧΩΡΙΣ ΛΕΞΕΙΣ');
  });
  it('ο τίτλος παίρνει τη μέρα και η λίστα τα άτομα της κατάστασης με τη σειρά· ό,τι δεν χωράει το λέει η εξαγωγή', async () => {
    const t = await sv2(1); const s0 = svState(); const g = s0.guards[D2]; const free = s0.people.filter(p => !Object.values(g).includes(p.id)).slice(0, 3);
    const s1: AppState = { ...s0, statuses: [...s0.statuses, ...free.map(p => stat(p.id, 'NOS'))] };
    const want = stateWho(s1, D2, 'st:NOS'); expect(want).toHaveLength(3);
    // ο τίτλος του εντύπου στο A1/B1 και δύο γραμμές για το νοσοκομείο κάτω από το έντυπο (βαθμός, ονοματεπώνυμο)
    const title = [...(await cells(t.buf))].find(([, v]) => v.startsWith('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ'))![0].split('|')[1];
    const last = Math.max(...t.truth.map(x => x.r)) + 2;
    const extra: MapSlot[] = [{ ref: title, t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}' },
      ...[0, 1].flatMap((i): MapSlot[] => [{ ref: 'A' + (last + i), t: 'list', state: 'st:NOS', i, part: 'rank' }, { ref: 'B' + (last + i), t: 'list', state: 'st:NOS', i, part: 'name' }])];
    const m = svMap(t); const r = await fillFroura(t.buf, withMaps(s1, [{ ...m, slots: [...m.slots, ...extra] }]), D2, 'spen'); const got = await cells(r.data);
    expect(got.get(t.sheet + '|' + title)).toBe('ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 16 ΝΟΕΜΒΡΙΟΥ 2026');
    for (const i of [0, 1]) { expect(got.get(t.sheet + '|B' + (last + i))).toBe(fullName(want[i]).toUpperCase()); expect(got.get(t.sheet + '|A' + (last + i))).toBe(rankTxt(want[i]).toUpperCase()); }
    expect(r.warnings).toEqual(['Η λίστα «Νοσοκομείο» έχει 3 άτομα και 2 κελιά στο πρότυπο: 1 δεν γράφτηκαν: ' + (want[2].last + ' ' + want[2].first.slice(0, 1) + '.').toUpperCase()]);
    expect(await othersChanged(t.buf, r.data, new Set([...m.slots, ...extra].map(x => t.sheet + '|' + x.ref)))).toEqual([]);
    // την επόμενη μέρα χωρίς κανέναν στο νοσοκομείο τα κελιά της λίστας αδειάζουν
    const m2 = { ...m, hash: tplHash(r.data), slots: [...m.slots, ...extra] };
    const got2 = await cells((await fillFroura(r.data, withMaps(s0, [m2]), D2, 'spen')).data);
    for (const i of [0, 1]) expect(got2.get(t.sheet + '|B' + (last + i))).toBeUndefined();
  }, 30000);
});

describe('Χάρτης προτύπου: αποθήκευση (εντολές setCellMap, dropCellMap)', () => {
  it('ο χάρτης μπαίνει στις ρυθμίσεις, ο ίδιος αριθμός αντικαθιστά, η αναίρεση τον βγάζει, ο χαλασμένος δεν αποθηκεύεται', async () => {
    const t = await sv2(1); const m = svMap(t); const s0 = svState();
    const r1 = apply(s0, { t: 'setCellMap', map: m, text: '«' + m.name + '»' }, ctx); expect(cellMapsOf(r1.state.settings)).toEqual([m]); expect(r1.text).toContain(m.name);
    const r2 = apply(r1.state, { t: 'setCellMap', map: { ...m, done: false }, text: 'x' }, ctx); expect(cellMapsOf(r2.state.settings)).toEqual([{ ...m, done: false }]);
    const other = { ...m, id: 'm2', phase: 'sven' as const }; const r3 = apply(r2.state, { t: 'setCellMap', map: other, text: 'x' }, ctx); expect(cellMapsOf(r3.state.settings).map(x => x.id)).toEqual(['m1', 'm2']);
    const r4 = apply(r3.state, { t: 'dropCellMap', id: 'm1', text: 'x' }, ctx); expect(cellMapsOf(r4.state.settings).map(x => x.id)).toEqual(['m2']);
    expect(apply(r4.state, { t: 'dropCellMap', id: 'none', text: 'x' }, ctx).state).toBe(r4.state);
    expect(() => apply(s0, { t: 'setCellMap', map: { ...m, slots: [{ ref: 'a1', t: 'seat', k: 'th1', part: 'name' }] } as CellMap, text: 'x' }, ctx)).toThrow(/δεν αποθηκεύεται/);
    // η εξαγωγή χρησιμοποιεί τον χάρτη που αποθηκεύτηκε
    expect((await fillFroura(t.buf, r1.state, D2, 'spen')).sheet).toBe(t.sheet);
  });
});

describe('Χάρτης προτύπου: ανάγνωση από τις ρυθμίσεις', () => {
  const ok = { id: 'a', kind: 'services', phase: 'spen', name: 'ΚΥ', sheet: 'ΚΥ', hash: 'abc', done: true, slots: [{ ref: 'C5', t: 'seat', k: 'th1', part: 'name' }, { ref: 'A1', t: 'text', text: 'ΤΗΣ {date}' }, { ref: 'C9', t: 'list', state: 'st:NOS', i: 0, part: 'who' }, { ref: 'AB12', sheet: 'ΑΛΛΟ', t: 'count', row: { keys: ['Στρατιώτες'] }, col: { t: 'state', keys: ['ka'] }, zero: true }] };
  it('σωστός χάρτης διαβάζεται όπως γράφτηκε', () => { expect(cellMapsOf({ cellMaps: [ok] as unknown as CellMap[] })).toEqual([ok]); });
  it('χαλασμένος χάρτης δεν χρησιμοποιείται καθόλου· οι άλλοι μένουν', () => {
    const bad: unknown[] = [
      null, 'x', { ...ok, id: 5 }, { ...ok, kind: 'roster' }, { ...ok, hash: '' }, { ...ok, slots: 'x' },
      { ...ok, slots: [{ ref: 'c5', t: 'seat', k: 'th1', part: 'name' }] }, { ...ok, slots: [{ ref: 'C0', t: 'seat', k: 'th1', part: 'name' }] },
      { ...ok, slots: [{ ref: 'C5', t: 'seat', k: 'th1', part: 'zzz' }] }, { ...ok, slots: [{ ref: 'C5', t: 'seat', k: '', part: 'name' }] },
      { ...ok, slots: [{ ref: 'C5', t: 'count', row: { keys: [] }, col: { t: 'force' } }] }, { ...ok, slots: [{ ref: 'C5', t: 'count', row: { keys: ['Στρατιώτες'] }, col: { t: 'new-kind' } }] },
      { ...ok, slots: [ok.slots[0], { ref: 'C6', t: 'text' }] }, { ...ok, slots: [{ ref: 'C6', t: 'list', state: 'st:ΑΓΝΩΣΤΟ', i: 0, part: 'name' }] }, { ...ok, slots: [{ ref: 'C6', t: 'list', state: 'st:NOS', i: -1, part: 'name' }] }, { ...ok, slots: [{ ref: 'C6', t: 'picture' }] }
    ];
    expect(cellMapsOf({ cellMaps: [...bad, ok] as unknown as CellMap[] })).toEqual([ok]);
    expect(cellMapsOf({})).toEqual([]);
    expect(cellMapsOf({ cellMaps: 'x' as unknown as CellMap[] })).toEqual([]);
  });
  it('χάρτης χωρίς done δεν είναι έτοιμος', () => { expect(cellMapsOf({ cellMaps: [{ ...ok, done: 1 }] as unknown as CellMap[] })[0].done).toBe(false); });
});
