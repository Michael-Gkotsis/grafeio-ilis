// biome-ignore-all format: dense test code, one line per check
// PB.3a (Michael 15/12, mockups A16-A21): the command `addServices` (the whole wizard «Οδηγός υπηρεσιών» = ONE command = one undo)
// and the pure rules of the draft (stages, the check sentences, the command the end sends). Fake data only.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { blocksOf, phaseList, phaseName, type AppState } from '../src/shared/domain';
import { codeErrors } from '../src/shared/codes';
import { fakeState } from './fixtures';
import type { ServiceIn } from '../src/core/commands/blockCmds';
import {
  STAGES, entryLine, finishCommand, finishProblem, firstChoice, formText, ownExcel, readyOf, setLabel, setProblem, setText, totalsOf, totalsText, countOf,
  type EditorReport, type Entry, type SetChoice,
} from '../src/renderer/features/svc-wizard/model/draft';

let seq = 0;
const ctx: Ctx = { today: '2026-12-15', newId: () => 'n' + ++seq };
const gate: ServiceIn = { name: 'Πύλη', kind: 'other', armed: true, n: 2, hrs: '', from: '2026-12-16' };
const tower: ServiceIn = { name: 'Σκοπιά Πυρομαχικών', kind: 'other', armed: false, n: 3, hrs: '' };
const copyOf = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('PB.3a: η εντολή addServices', () => {
  it('το κενό σετ δουλεύει όταν μπει σε ισχύ: αυτόματη συμπλήρωση γεμίζει μόνο τις νέες θέσεις', () => {
    const r = apply(fakeState(30), { t: 'addServices', set: { kind: 'new', name: 'Γιορτές', from: 'sven', empty: true }, services: [gate] }, ctx);
    const id = r.state.settings.phases!.at(-1)!.id;
    const on = apply(r.state, { t: 'setPhase', phase: id }, ctx).state;
    const filled = apply(on, { t: 'autofill', date: '2026-12-16' }, ctx).state;
    const gateKeys = blocksOf(on.settings, id).find((b) => b.name === 'Πύλη')!.posts.map((p) => p.k);
    expect(gateKeys.some((k) => filled.guards['2026-12-16']?.[k])).toBe(true);
  });
  it('κενό νέο σετ + 2 υπηρεσίες = ΜΙΑ εντολή· το αρχικό state δεν αλλάζει (ένα undo το γυρνά ακριβώς)', () => {
    const s = fakeState(20);
    const before = copyOf(s);
    const r = apply(s, { t: 'addServices', set: { kind: 'new', name: 'άσκηση δεκ', from: 'sven', empty: true }, services: [gate, tower] }, ctx);
    expect(s).toEqual(before);
    const id = r.state.settings.phases!.at(-1)!.id;
    expect(phaseName(r.state.settings, id)).toBe('ΑΣΚΗΣΗ ΔΕΚ');
    expect(blocksOf(r.state.settings, id).filter((b) => b.kind !== 'ly').map((b) => b.name)).toEqual(['Πύλη', 'Σκοπιά Πυρομαχικών']);
    expect(blocksOf(r.state.settings, id).filter((b) => b.kind === 'ly')).toHaveLength(blocksOf(s.settings, 'sven').filter((b) => b.kind === 'ly').length);
    expect(blocksOf(r.state.settings, id).find((b) => b.name === 'Πύλη')!.from).toBe('2026-12-16');
    expect(codeErrors(r.state.settings)).toEqual([]);
    expect(r.state.settings.phase).toBe(s.settings.phase);
    expect(r.text).toContain('ΑΣΚΗΣΗ ΔΕΚ');
    expect(r.text).toContain('2 υπηρεσίες');
  });
  it('κενό σετ δεν παίρνει υπηρεσίες ούτε χάρτη του εντύπου· το σετ που αντιγράφεται μένει όπως ήταν', () => {
    const s0 = fakeState(20);
    const sven = blocksOf(s0.settings, 'sven').find((b) => b.kind !== 'ly')!;
    const s: AppState = { ...s0, settings: { ...s0.settings, cellMaps: [{ id: 'm1', kind: 'services', phase: 'sven', hash: 'ab', slots: [] } as never] } };
    const r = apply(s, { t: 'addServices', set: { kind: 'new', name: 'Κενό', from: 'sven', empty: true }, services: [gate] }, ctx);
    const id = r.state.settings.phases!.at(-1)!.id;
    expect(blocksOf(r.state.settings, id).some((b) => b.id === sven.id)).toBe(false);
    expect(r.state.settings.cellMaps).toEqual(s.settings.cellMaps);
    expect(blocksOf(r.state.settings, 'sven')).toEqual(blocksOf(s.settings, 'sven'));
  });
  it('αντίγραφο σετ κρατά υπηρεσίες και χάρτες (όπως το addPhase) και προσθέτει τις νέες μόνο στο νέο σετ', () => {
    const s0 = fakeState(20);
    const s: AppState = { ...s0, settings: { ...s0.settings, cellMaps: [{ id: 'm1', kind: 'services', phase: 'sven', hash: 'ab', slots: [] } as never] } };
    const r = apply(s, { t: 'addServices', set: { kind: 'new', name: 'Γιορτές', from: 'sven', empty: false }, services: [tower] }, ctx);
    const id = r.state.settings.phases!.at(-1)!.id;
    const base = blocksOf(s.settings, 'sven').filter((b) => !b.gone).map((b) => b.id);
    expect(blocksOf(r.state.settings, id).map((b) => b.id).slice(0, base.length)).toEqual(base);
    expect(blocksOf(r.state.settings, id).at(-1)!.name).toBe('Σκοπιά Πυρομαχικών');
    expect(blocksOf(r.state.settings, 'sven').some((b) => b.name === 'Σκοπιά Πυρομαχικών')).toBe(false);
    expect((r.state.settings.cellMaps || []).filter((m: any) => m.phase === id)).toHaveLength(1);
    expect((r.state.settings.cellMaps || []).filter((m: any) => m.phase === 'sven')).toHaveLength(1);
  });
  it('στο σετ που ισχύει: οι υπηρεσίες προστίθενται με τη σειρά, με ελεύθερους κωδικούς', () => {
    const s = fakeState(20);
    const r = apply(s, { t: 'addServices', set: { kind: 'current', phase: 'sven' }, services: [gate, tower] }, ctx);
    const names = blocksOf(r.state.settings, 'sven').map((b) => b.name);
    expect(names.slice(-2)).toEqual(['Πύλη', 'Σκοπιά Πυρομαχικών']);
    expect(phaseList(r.state.settings).length).toBe(phaseList(s.settings).length);
    expect(codeErrors(r.state.settings)).toEqual([]);
  });
  it('άγνωστο σετ, κακό όνομα ή υπάρχον όνομα: η εντολή αποτυγχάνει ολόκληρη', () => {
    const s = fakeState(20);
    expect(() => apply(s, { t: 'addServices', set: { kind: 'current', phase: 'nope' }, services: [gate] }, ctx)).toThrow(/σετ υπηρεσιών/);
    expect(() => apply(s, { t: 'addServices', set: { kind: 'new', name: '  ', from: 'sven', empty: true }, services: [gate] }, ctx)).toThrow(/όνομα/);
    expect(() => apply(s, { t: 'addServices', set: { kind: 'new', name: 'σπεν', from: 'sven', empty: true }, services: [gate] }, ctx)).toThrow(/Υπάρχει ήδη/);
    expect(() => apply(s, { t: 'addServices', set: { kind: 'current', phase: 'sven' }, services: [gate, { ...tower, name: ' ' }] }, ctx)).toThrow(/όνομα/);
  });
});

const report = (over: Partial<EditorReport> = {}): EditorReport => ({ service: gate, why: '', name: 'Πύλη', seats: 2, armed: true, hours: 'Όλη μέρα', snap: {}, like: {}, ...over });
const entry = (id: number, r: EditorReport | null): Entry => ({ id, report: r, start: undefined });

describe('PB.3a: το προσχέδιο (καθαροί κανόνες)', () => {
  const st = fakeState(5).settings;
  it('3 στάδια με τη σειρά του σχεδίου· ξεκινά στο σετ που ισχύει', () => {
    expect(STAGES.map((x) => x[1])).toEqual(['Σετ', 'Υπηρεσίες', 'Έντυπο και έλεγχος']);
    expect(firstChoice(st)).toEqual({ where: 'current', how: 'empty', from: 'sven', name: '' });
    expect(countOf(st, 'sven')).toBeGreaterThan(0);
  });
  it('το «Επόμενο» του σταδίου 1 κλείνει μόνο για νέο σετ με κακό όνομα', () => {
    const c = firstChoice(st);
    expect(setProblem(st, c)).toBe('');
    const n: SetChoice = { ...c, where: 'new' };
    expect(setProblem(st, n)).toContain('Λείπει');
    expect(setProblem(st, { ...n, name: 'α/β' })).toContain('αρχείου');
    expect(setProblem(st, { ...n, name: 'ΣΠΕΝ' })).toContain('Υπάρχει ήδη');
    expect(setProblem(st, { ...n, name: 'φρουρά Άσκηση' })).toBe('');
    expect(setLabel(st, { ...n, name: 'φρουρά Άσκηση' })).toBe('ΑΣΚΗΣΗ');
    expect(setLabel(st, c)).toBe('ΣΒΕΝ');
  });
  it('ο έλεγχος του τέλους: καμία υπηρεσία, ημιτελής υπηρεσία, κενή που αγνοείται', () => {
    const c = firstChoice(st);
    expect(finishProblem(st, c, [entry(1, null)])).toContain('τουλάχιστον μία');
    expect(finishProblem(st, c, [entry(1, report()), entry(2, report({ service: null, name: 'Χ', why: 'Λείπει: Όνομα' }))])).toContain('δεν είναι έτοιμη');
    expect(finishProblem(st, c, [entry(1, report()), entry(2, report({ service: null, name: '', why: 'Λείπει: Όνομα' }))])).toBe('');
    expect(readyOf([entry(1, report()), entry(2, null)])).toEqual([gate]);
  });
  it('οι λέξεις της λίστας και του ελέγχου', () => {
    expect(entryLine(report())).toBe('Πύλη · 2 θέσεις · ένοπλη');
    expect(entryLine(report({ name: '', seats: 1, armed: false }))).toBe('Νέα υπηρεσία · 1 θέση · άοπλη');
    const list = [entry(1, report()), entry(2, report({ service: tower, name: 'Σκοπιά', seats: 3, armed: false }))];
    expect(totalsOf(list)).toEqual({ services: 2, seats: 5, armed: 2, unarmed: 3 });
    expect(totalsText(totalsOf(list))).toBe('2 υπηρεσίες · 5 θέσεις · 2 ένοπλες · 3 άοπλες');
    expect(totalsText({ services: 1, seats: 1, armed: 0, unarmed: 1 })).toBe('1 υπηρεσία · 1 θέση · 1 άοπλη');
    expect(setText(st, { where: 'new', how: 'empty', from: 'sven', name: 'Άσκηση' })).toBe('ΦΡΟΥΡΑ ΑΣΚΗΣΗ · από την αρχή · το διαλέγεις στις Θέσεις');
    expect(setText(st, { where: 'new', how: 'copy', from: 'spen', name: 'Άσκηση' })).toContain('όπως το ΣΠΕΝ');
    expect(formText(false)).toContain('Το έντυπο της εφαρμογής');
    expect(formText(true)).toContain('Χάρτης');
  });
  it('το έντυπο: με αρχείο της μονάδας για τη φόρμα του σετ → Excel της μονάδας, αλλιώς της εφαρμογής', () => {
    const c = firstChoice(st);
    expect(ownExcel(st, c)).toBe(false);
    const own = { ...st, forms: { froura: { file: 'C:/x/froura.xlsx' } } };
    expect(ownExcel(own, c)).toBe(true);
    expect(ownExcel(own, { ...c, from: 'spen' })).toBe(false);
  });
  it('η εντολή του τέλους είναι μία, με τις έτοιμες υπηρεσίες μόνο', () => {
    const list = [entry(1, report()), entry(2, null)];
    expect(finishCommand(firstChoice(st), list)).toEqual({ t: 'addServices', set: { kind: 'current', phase: 'sven' }, services: [gate] });
    expect(finishCommand({ where: 'new', how: 'copy', from: 'spen', name: 'Χ' }, list)).toEqual({ t: 'addServices', set: { kind: 'new', name: 'Χ', from: 'spen', empty: false }, services: [gate] });
    expect(finishCommand({ where: 'new', how: 'empty', from: 'sven', name: 'Χ' }, list).set).toMatchObject({ empty: true });
  });
});
