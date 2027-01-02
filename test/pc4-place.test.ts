// biome-ignore-all format: dense test code, one line per check
// PC.4a (mockups C7 and C8, Michael Q17 = «wait»): «Νέα υπηρεσία» › «Στο χαρτί». `addBlock` has the optional `at`; the copy of the rows
// of a service for the new one (rows that each hold another seat); the answers of the step; the copy the map receives. Fake data only.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/core/commands';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { copyPlan } from '../src/core/excel-in/cellMapCopy';
import type { SvcOpt } from '../src/core/excel-in/cellMapEdit';
import { placeOp, placeRows } from '../src/core/excel-in/cellMapPlace';
import { blocksOf } from '../src/core/model/settingsAccess';
import { placedNote, placedOp, newSvcOf } from '../src/renderer/features/cell-map/model/usePlaced';
import { PLACE_START, atOf, canMove, lookChoices, lookOf, pendingOf, posOf, shownOf, unitPaper } from '../src/renderer/features/duty-blocks/model/place';
import { NEW_STEPS, PLACED_STEPS, stepsOf, stepWhy } from '../src/renderer/features/duty-blocks/model/steps';
import { initialForm } from '../src/renderer/features/duty-blocks/model/view';
import { fakeState } from './fixtures';

let seq = 0;
const ctx: Ctx = { today: '2026-12-15', newId: () => 'p' + ++seq };
const add = (at?: number) => ({ t: 'addBlock' as const, phase: 'sven' as const, name: 'Σκοπός δεξαμενής', armed: false, n: 3, per: 1, hrs: '', ...(at != null ? { at } : {}) });
const ids = (s: ReturnType<typeof fakeState>) => blocksOf(s.settings, 'sven').map((b) => b.id);

describe('addBlock: το προαιρετικό πεδίο `at`', () => {
  it('χωρίς `at` η υπηρεσία μπαίνει τελευταία, όπως πάντα', () => {
    const s = fakeState(10);
    const out = apply(s, add(), ctx).state;
    const list = ids(out);
    expect(list).toHaveLength(ids(s).length + 1);
    expect(list.slice(0, -1)).toEqual(ids(s));
    expect(blocksOf(out.settings, 'sven').at(-1)?.name).toBe('Σκοπός δεξαμενής');
  });
  it('με `at` μπαίνει στη θέση που ζητήθηκε και οι άλλες μένουν με την ίδια σειρά', () => {
    const s = fakeState(10);
    const before = ids(s);
    const out = apply(s, add(2), ctx).state;
    const list = ids(out);
    expect(blocksOf(out.settings, 'sven')[2].name).toBe('Σκοπός δεξαμενής');
    expect(list.filter((x) => before.includes(x))).toEqual(before);
  });
  it('το `at` κόβεται μέσα στη λίστα (πολύ μεγάλο = στο τέλος, αρνητικό = στην αρχή)', () => {
    const s = fakeState(10);
    expect(blocksOf(apply(s, add(999), ctx).state.settings, 'sven').at(-1)?.name).toBe('Σκοπός δεξαμενής');
    expect(blocksOf(apply(s, add(-5), ctx).state.settings, 'sven')[0].name).toBe('Σκοπός δεξαμενής');
  });
  it('το αποτέλεσμα με `at` ίσο με το τέλος είναι ίδιο με το αποτέλεσμα χωρίς `at` (ίδιο byte-for-byte)', () => {
    const s = fakeState(10);
    const end = ids(s).length;
    expect(JSON.stringify(apply(s, add(end), { ...ctx, newId: () => 'same' }).state)).toBe(JSON.stringify(apply(s, add(), { ...ctx, newId: () => 'same' }).state));
  });
});

/** The unit's form: the service X has its three seats on rows 5, 6, 7 (a label on row 5); the new service has three seats. */
const X: SvcOpt = { value: 'blk:x', label: 'ΣΚΟΠΟΣ ΠΥΛΗΣ', seats: [{ k: 'x1', label: '1ος' }, { k: 'x2', label: '2ος' }, { k: 'x3', label: '3ος' }] };
const Y: SvcOpt = { value: 'blk:y', label: 'ΣΚΟΠΟΣ ΠΥΡΟΜΑΧΙΚΩΝ', seats: [{ k: 'y1', label: '1ος' }, { k: 'y2', label: '2ος' }] };
const N: SvcOpt = { value: 'blk:n', label: 'Σκοπός δεξαμενής', seats: [{ k: 'n1', label: '1ος' }, { k: 'n2', label: '2ος' }, { k: 'n3', label: '3ος' }] };
const seat = (ref: string, k: string): MapSlot => ({ ref, t: 'seat', k, part: 'who' });
const slots: MapSlot[] = [seat('D5', 'x1'), seat('D6', 'x2'), seat('D7', 'x3'), seat('D8', 'y1'), seat('D9', 'y2')];
const svcs = [X, Y, N];

describe('οι γραμμές μιας υπηρεσίας και το αντίγραφο για τη νέα', () => {
  it('`placeRows`: από το πρώτο ως το τελευταίο κελί θέσης· καμία θέση με κελί = null', () => {
    expect(placeRows(slots, svcs, 'blk:x')).toEqual({ r: 5, n: 3, to: 7 });
    expect(placeRows(slots, svcs, 'blk:n')).toBeNull();
    expect(placeRows(slots, svcs, 'blk:nope')).toBeNull();
  });
  it('`placeOp`: ΜΙΑ αλλαγή «αντιγραφή», 1 φορά, για τη νέα υπηρεσία· κάτω από τις γραμμές της «under» όταν υπάρχει', () => {
    expect(placeOp(slots, svcs, 'blk:x', 'blk:n')).toEqual({ t: 'copy', r: 5, n: 3, to: 7, times: 1, svc: 'blk:n' });
    expect(placeOp(slots, svcs, 'blk:x', 'blk:n', 'blk:y')).toMatchObject({ r: 5, n: 3, to: 9 });
    expect(placeOp(slots, svcs, 'blk:x', 'blk:n', 'blk:n')).toMatchObject({ to: 7 });
    expect(placeOp(slots, svcs, 'blk:n', 'blk:n')).toBeNull();
    expect(placeOp(slots, svcs, 'blk:x', 'blk:ghost')).toBeNull();
  });
  it('γραμμές που κρατούν η καθεμιά ΑΛΛΗ θέση: οι θέσεις 1ος, 2ος, 3ος της νέας πάνε στις γραμμές με τη σειρά', () => {
    const op = placeOp(slots, svcs, 'blk:x', 'blk:n')!;
    const texts: Record<string, string> = { A8: 'ΣΚΟΠΟΣ ΠΥΛΗΣ', B8: '1', B9: '2', B10: '3', C8: '13:00 - 15:00', C9: '15:00 - 17:00' };
    const plan = copyPlan(op, slots, texts, svcs, (k) => (k === 'n2' ? '15:00 - 17:00' : '13:00 - 15:00'));
    expect(plan.slots.map((x) => [x.ref, x.t === 'seat' && x.k])).toEqual([['D8', 'n1'], ['D9', 'n2'], ['D10', 'n3']]);
    const prop = (ref: string) => plan.props.find((x) => x.ref === ref);
    expect(prop('A8')).toMatchObject({ text: 'ΣΚΟΠΟΣ ΔΕΞΑΜΕΝΗΣ' });
    expect(prop('B9')).toMatchObject({ text: '2' });
    expect(prop('B10')).toMatchObject({ text: '3' });
    expect(prop('C9')).toMatchObject({ text: '15:00 - 17:00' });
  });
  it('μια υπηρεσία με μία θέση ανά αντίγραφο (όπως πριν) δεν αλλάζει: οι θέσεις πάνε ανά αντίγραφο', () => {
    const one: SvcOpt = { value: 'blk:o', label: 'ΟΔΗΓΟΣ', seats: [{ k: 'o1', label: '1' }] };
    const m: SvcOpt = { value: 'blk:m', label: 'ΜΑΓΕΙΡΕΙΑ', seats: [{ k: 'm1', label: '1' }, { k: 'm2', label: '2' }] };
    const op = { t: 'copy' as const, r: 9, n: 1, to: 9, times: 2, svc: 'blk:m' };
    const plan = copyPlan(op, [seat('C9', 'o1')], {}, [one, m], () => undefined);
    expect(plan.slots.map((x) => [x.ref, x.t === 'seat' && x.k])).toEqual([['C10', 'm1'], ['C11', 'm2']]);
  });
});

describe('το αντίγραφο που παίρνει ο χάρτης', () => {
  const pending = { phase: 'sven', name: 'Σκοπός δεξαμενής', like: 'blk:x', under: 'blk:y' };
  it('η νέα υπηρεσία βρίσκεται με το όνομα (η τελευταία με αυτό), και η αλλαγή βγαίνει από τα κελιά του χάρτη', () => {
    expect(newSvcOf([X, N, { ...N, value: 'blk:n2' }], 'Σκοπός δεξαμενής')?.value).toBe('blk:n2');
    expect(placedOp(pending, slots, svcs)).toMatchObject({ t: 'copy', r: 5, n: 3, to: 9, svc: 'blk:n' });
    expect(placedOp(pending, slots, [X, Y])).toBeNull();
    expect(placedOp({ ...pending, like: 'blk:n' }, slots, svcs)).toBeNull();
  });
  it('το μήνυμα του χάρτη: καθόλου πριν γίνει το αντίγραφο, μετά ο αριθμός γραμμών, η γραμμή και οι κίτρινες προτάσεις', () => {
    const empty = { slots: [], props: [], skip: [] };
    expect(placedNote(pending, empty, svcs)).toBeNull();
    const op = placedOp(pending, slots, svcs)!;
    const d = { ...empty, ops: [op], props: [{ ref: 'A10', t: 'text' as const, text: 'X' }, { ref: 'B11', t: 'text' as const, text: '1' }, { ref: 'A3', t: 'text' as const, text: 'old' }] };
    expect(placedNote(pending, d, svcs)).toEqual({ name: 'Σκοπός δεξαμενής', like: 'ΣΚΟΠΟΣ ΠΥΛΗΣ', rows: 3, under: 9, proposals: ['A10', 'B11'] });
    expect(placedNote(undefined, d, svcs)).toBeNull();
  });
});

describe('τα βήματα και οι απαντήσεις του «Στο χαρτί»', () => {
  it('το πέμπτο βήμα μπαίνει πριν τον έλεγχο· ο οδηγός υπηρεσιών κρατά τα 4', () => {
    expect(PLACED_STEPS.map(([k]) => k)).toEqual(['name', 'hours', 'arms', 'place', 'review']);
    expect(stepsOf(false)).toBe(NEW_STEPS);
    expect(stepsOf(true)).toBe(PLACED_STEPS);
    expect(stepWhy('place', initialForm(undefined))).toBe('');
  });
  it('θέση: στο τέλος αν δεν κουνήθηκε (`at` λείπει)· το ▲ περνά και τα Λ/Υ, Δ/Υ ως την αρχή', () => {
    const s = fakeState(10);
    const shown = shownOf(s, 'sven');
    expect(posOf(PLACE_START, shown)).toBe(shown.length);
    expect(atOf(s, 'sven', shown.length)).toBeUndefined();
    const at = atOf(s, 'sven', shown.length - 1)!;
    expect(blocksOf(s.settings, 'sven')[at].id).toBe(shown.at(-1)!.id);
    const ly = shown.findIndex((b) => b.kind === 'ly');
    expect(ly).toBe(0);
    expect(canMove(shown, ly + 1, -1)).toBe(true);
    expect(atOf(s, 'sven', 0)).toBe(0);
    expect(canMove(shown, 0, -1)).toBe(false);
    expect(canMove(shown, shown.length, 1)).toBe(false);
  });
  it('το Excel της μονάδας προσφέρεται μόνο με αρχείο και ΤΕΛΕΙΩΜΕΝΟ χάρτη του σετ', () => {
    const s = fakeState(10);
    expect(unitPaper(s, 'sven')).toBeNull();
    const file = { ...s, settings: { ...s.settings, forms: { froura: { file: 'C:/x/ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ.xlsx' } } } };
    expect(unitPaper(file, 'sven')).toBeNull();
    const first = shownOf(s, 'sven').find((b) => b.kind !== 'ly')!;
    const seatK = first.posts[0].k;
    const mapOf = (done: boolean, phase = 'sven') => ({ id: 'm1', kind: 'services', phase, name: 'ΦΡΟΥΡΑ_ΜΟΝΑΔΑΣ', sheet: 'ΚΥ', hash: 'h', done, slots: [{ ref: 'D5', t: 'seat', k: seatK, part: 'who' }] });
    const withMap = (m: unknown, f = file) => ({ ...f, settings: { ...f.settings, cellMaps: [m] as never } });
    expect(unitPaper(withMap(mapOf(false)), 'sven')).toBeNull();
    expect(unitPaper(withMap(mapOf(true, 'spen')), 'sven')).toBeNull();
    const xls = { ...s, settings: { ...s.settings, forms: { froura: { file: 'C:/x/old.xls' } } } };
    expect(unitPaper(withMap(mapOf(true), xls), 'sven')).toBeNull();
    const ready = withMap(mapOf(true));
    const paper = unitPaper(ready, 'sven')!;
    expect(paper.form).toBe('froura');
    expect(lookChoices(paper).map((x) => x.value)).toEqual(['blk:' + first.id]);
    // the look: the service above the new one, else the first below; «Απλή» = none; the map receives it only when the Excel is ticked
    const shown = shownOf(ready, 'sven');
    expect(lookOf(PLACE_START, shown, shown.length, lookChoices(paper))).toBe('blk:' + first.id);
    expect(lookOf({ ...PLACE_START, look: 'simple' }, shown, shown.length, lookChoices(paper))).toBe('');
    const p = pendingOf(ready, 'sven', ' Νέα ', { ...PLACE_START, pos: shown.length }, paper)!;
    expect(p).toMatchObject({ phase: 'sven', name: 'Νέα', like: 'blk:' + first.id, under: 'blk:' + shown.at(-1)!.id });
    expect(pendingOf(ready, 'sven', 'Νέα', { ...PLACE_START, excel: false }, paper)).toBeNull();
    expect(pendingOf(ready, 'sven', 'Νέα', { ...PLACE_START, look: 'simple' }, paper)).toBeNull();
  });
});

describe('PC.4a: η νέα υπηρεσία βρίσκεται με το id της', () => {
  it('με id: η υπηρεσία με αυτό το id, όχι η τελευταία με το ίδιο όνομα', () => {
    const a = { value: 'blk:a', label: 'Σκοπός', seats: [] };
    const b = { value: 'blk:b', label: 'Σκοπός', seats: [] };
    expect(newSvcOf([a, b], 'Σκοπός', 'blk:a')?.value).toBe('blk:a');
    expect(newSvcOf([a, b], 'Σκοπός')?.value).toBe('blk:b');
    expect(newSvcOf([a, b], 'Σκοπός', 'blk:c')).toBeUndefined();
  });
});
