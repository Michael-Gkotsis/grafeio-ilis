// biome-ignore-all format: dense test code, one line per check
// PR 2.5 «Μία απουσία, η ίδια απάντηση σε κάθε χαρτί» (P-257 P-237 P-053 P-202 P-121 P-144 P-137 P-058 P-105 c): the rules, without a screen.
// Only made-up names (fakeState).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { hkaiCounts, planStatusChange, statusesOn } from '../src/shared/rules';
import { listOf, listRows, moveChoice, moveStays, apsMove, statusLbl, moveItem, MOVE_WHYS, moveCode } from '../src/shared/ranks';
import { stateWho } from '../src/core/excel-in/listSvc';
import { overlapsOf } from '../src/core/statuses/overlap';
import { scanRecords } from '../src/renderer/pages/today/model/view';
import { awayDeltaOf } from '../src/renderer/pages/outs/model/outDelta';
import { fakeState } from './fixtures';

const TODAY = '2026-01-29';
let seq = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'n' + ++seq });
const world = (...st: Status[]): AppState => { const s = fakeState(8); s.statuses = st; return s; };
const NOS: Status = { id: 'nos', pid: 1, type: 'NOS', from: '2026-01-27', to: TODAY, open: true };

describe('P-257: οι λίστες καταστάσεων των εντύπων ακολουθούν «ποια φαίνεται» (top)', () => {
  const SICK: Status = { id: 'sk', pid: 1, type: 'SICK', from: '2026-01-28', to: '2026-02-02', fromTime: '15:00' };
  it('με top στην αναρρωτική: ο άνθρωπος είναι μόνο στην ΑΝΑΡΡΩΤΙΚΕΣ, όχι στο ΝΟΣΟΚΟΜΕΙΟ', () => {
    const s = world(NOS, { ...SICK, top: 1 });
    expect(stateWho(s, '2026-01-29', 'st:NOS')).toEqual([]);
    expect(stateWho(s, '2026-01-29', 'st:SICK').map((p) => p.id)).toEqual([1]);
  });
  it('χωρίς top: όπως πριν (το νοσοκομείο μπαίνει πρώτο), και πάλι σε μία λίστα', () => {
    const s = world(NOS, SICK);
    expect(stateWho(s, '2026-01-29', 'st:NOS').map((p) => p.id)).toEqual([1]);
    expect(stateWho(s, '2026-01-29', 'st:SICK')).toEqual([]);
  });
  it('η λίστα «όλοι οι απόντες» έχει τον άνθρωπο μία φορά, με την άδεια που φαίνεται', () => {
    const s = world(NOS, { ...SICK, top: 1 });
    const r = stateWho(s, '2026-01-29', 'st:ABS');
    expect(r.map((p) => p.id)).toEqual([1]);
  });
  it('άνθρωπος με μία κατάσταση: λίστα όπως πριν', () => {
    const s = world({ id: 'e', pid: 2, type: 'EY', from: '2026-01-28', to: '2026-01-30' });
    expect(stateWho(s, '2026-01-29', 'st:EY').map((p) => p.id)).toEqual([2]);
  });
});

describe('P-257: «Κλείσε το νοσοκομείο» μαζί με τη νέα απουσία, μία εντολή', () => {
  const cmd = { type: 'SICK' as const, pids: [1], from: '2026-01-28', to: '2026-02-02', fromTime: '15:00', closeIds: ['nos'], force: true };
  it('με ώρα: το νοσοκομείο τελειώνει τη μέρα και ώρα της νέας, η νέα γράφεται, χωρίς επικάλυψη', () => {
    const r = run(world(NOS), { t: 'declare', cmd });
    const h = r.state.statuses.find((x) => x.id === 'nos')!;
    expect([h.to, h.toTime, h.open]).toEqual(['2026-01-28', '15:00', undefined]);
    expect(r.state.statuses.filter((x) => x.type === 'SICK')).toHaveLength(1);
    expect(overlapsOf(r.state.statuses, '2026-01-28')).toEqual([]);
    expect(r.text).toContain('Νοσοκομείο έως 28/01 15:00');
    expect(hkaiCounts(r.state, '2026-01-31').cols.an.map((p) => p.id)).toEqual([1]);
  });
  it('χωρίς ώρα: το νοσοκομείο τελειώνει την προηγούμενη μέρα', () => {
    const r = run(world(NOS), { t: 'declare', cmd: { ...cmd, fromTime: undefined } });
    const h = r.state.statuses.find((x) => x.id === 'nos')!;
    expect([h.to, h.toTime, h.open]).toEqual(['2026-01-27', undefined, undefined]);
    expect(statusesOn(r.state.statuses, 1, '2026-01-28').map((x) => x.type)).toEqual(['SICK']);
  });
  it('μόνο ανοιχτό νοσοκομείο του ίδιου ανθρώπου που ξεκίνησε νωρίτερα κλείνει· τα άλλα μένουν', () => {
    const other: Status = { id: 'o2', pid: 2, type: 'NOS', from: '2026-01-27', to: TODAY, open: true };
    const closed: Status = { id: 'c', pid: 1, type: 'NOS', from: '2026-01-01', to: '2026-01-05' };
    const r = run(world(NOS, other, closed), { t: 'declare', cmd: { ...cmd, closeIds: ['nos', 'o2', 'c'] } });
    expect(r.state.statuses.find((x) => x.id === 'o2')).toEqual(other);
    expect(r.state.statuses.find((x) => x.id === 'c')).toEqual(closed);
  });
  it('η νέα απουσία πάνω από ανοιχτό νοσοκομείο: το σχέδιο το βρίσκει ως επικάλυψη', () => {
    const p = planStatusChange(world(NOS), { type: 'SICK', pids: [1], from: '2026-01-28', to: '2026-02-02' }, TODAY);
    expect(p.overlaps.map((o) => o.status.id)).toEqual(['nos']);
  });
  it('οι δύο που συναντιούνται την ίδια ώρα δεν είναι επικάλυψη στο κουτί των Αδειών', () => {
    const both = [{ ...NOS, open: undefined, to: '2026-01-28', toTime: '15:00' }, { id: 'sk', pid: 1, type: 'SICK' as const, from: '2026-01-28', fromTime: '15:00', to: '2026-02-02' }];
    expect(overlapsOf(both, '2026-01-28')).toEqual([]);
    expect(overlapsOf([{ ...both[0], toTime: '16:00' }, both[1]], '2026-01-28')).toHaveLength(1);
  });
});

describe('P-237: έξοδοι των ημερών μιας κατάστασης', () => {
  const o = (id: string, from: string, to = from): Status => ({ id, pid: 1, type: 'OUT', from, to });
  const aps = { type: 'APS' as const, pids: [1], from: '2026-01-22', to: '2026-01-24' };
  it('το σχέδιο βρίσκει ΟΛΕΣ τις εξόδους των ημερών, χωρίς να τις βάλει στις επικαλύψεις όταν υπάρχει άλλη', () => {
    const s = world(o('a', '2026-01-22'), o('b', '2026-01-23'), o('c', '2026-01-25'));
    const p = planStatusChange(s, aps, TODAY);
    expect(p.outs.map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('μια άδεια πάνω στις ίδιες μέρες φαίνεται πρώτη στις επικαλύψεις (όχι η έξοδος)', () => {
    const s = world(o('a', '2026-01-22'), { id: 'lv', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-21', to: '2026-01-23' });
    const p = planStatusChange(s, aps, TODAY);
    expect(p.overlaps[0].status.id).toBe('lv');
  });
  it('dropOuts: βγαίνουν μόνο οι έξοδοι των ημερών· οι μέρες πριν και μετά μένουν· μία εντολή', () => {
    const s = world(o('a', '2026-01-22'), o('b', '2026-01-23'), o('far', '2026-01-20', '2026-01-26'));
    const r = run(s, { t: 'declare', cmd: { ...aps, force: true, dropOuts: true } });
    const outs = r.state.statuses.filter((x) => x.type === 'OUT').map((x) => x.from + '–' + x.to).sort();
    expect(outs).toEqual(['2026-01-20–2026-01-21', '2026-01-25–2026-01-26']);
    expect(r.state.statuses.filter((x) => x.type === 'APS')).toHaveLength(1);
  });
  it('χωρίς dropOuts οι έξοδοι μένουν (όπως πριν)', () => {
    const r = run(world(o('a', '2026-01-22')), { t: 'declare', cmd: { ...aps, force: true } });
    expect(r.state.statuses.filter((x) => x.type === 'OUT')).toHaveLength(1);
  });
  it('το σχέδιο γράφει στο «Επηρεάζει» τις εξόδους που βγαίνουν', () => {
    const p = planStatusChange(world(o('a', '2026-01-22')), { ...aps, dropOuts: true }, TODAY);
    expect(p.files.some((f) => f.fn === 'Εξοδούχοι' && /Βγαίνουν οι έξοδοι/.test(f.desc))).toBe(true);
  });
  it('«Παρόντες απόψε»: όποιος είναι απών δεν αλλάζει τον αριθμό όταν βγαίνει η έξοδός του', () => {
    const diffs = [{ pid: 1, from: 'OUT', to: null }, { pid: 2, from: 'OUT', to: null }, { pid: 3, from: null, to: 'OUT' }] as Parameters<typeof awayDeltaOf>[0];
    expect(awayDeltaOf(diffs, new Map())).toBe(-1);
    expect(awayDeltaOf(diffs, new Map([[1, {}]]))).toBe(0);
  });
});

describe('P-121: ΕΥ πάνω στις μέρες άδειας ρωτά, όπως δύο απουσίες', () => {
  const lv: Status = { id: 'lv', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-23', to: '2026-01-28' };
  it('ΕΥ πάνω σε άδεια: επικάλυψη', () => {
    const p = planStatusChange(world(lv), { type: 'EY', pids: [1], from: '2026-01-23', to: '2026-01-24' }, TODAY);
    expect(p.overlaps.map((o) => o.status.id)).toEqual(['lv']);
  });
  it('ΕΥ πάνω σε νοσοκομείο: επικάλυψη· ΕΥ σε άλλες μέρες ή άλλος άνθρωπος: καμία', () => {
    expect(planStatusChange(world(NOS), { type: 'EY', pids: [1], from: '2026-01-28', to: '2026-01-29' }, TODAY).overlaps).toHaveLength(1);
    expect(planStatusChange(world(lv), { type: 'EY', pids: [1], from: '2026-01-29', to: '2026-01-30' }, TODAY).overlaps).toHaveLength(0);
    expect(planStatusChange(world(lv), { type: 'EY', pids: [2], from: '2026-01-23', to: '2026-01-24' }, TODAY).overlaps).toHaveLength(0);
  });
  it('ΕΑ πάνω σε άδεια: όπως πριν, δεν ρωτά', () => {
    expect(planStatusChange(world(lv), { type: 'EA', pids: [1], from: '2026-01-23', to: '2026-01-24' }, TODAY).overlaps).toHaveLength(0);
  });
});

describe('P-144: «Τελειώνει νωρίτερα» με ώρα για απουσία χωρίς λήξη', () => {
  const adk: Status = { id: 'adk', pid: 1, type: 'ADK', from: '2026-01-27', to: TODAY, open: true };
  it('η εντολή endLeave δουλεύει για αδικαιολόγητη απουσία: μέρα και ώρα επιστροφής', () => {
    const r = run(world(adk), { t: 'endLeave', id: 'adk', date: '2026-01-28', time: '23:40' });
    const x = r.state.statuses[0];
    expect([x.to, x.toTime, x.open]).toEqual(['2026-01-28', '23:40', undefined]);
  });
  it('η δήλωση παίρνει ώρες και για αδικαιολόγητη απουσία', () => {
    const r = run(world(), { t: 'declare', cmd: { type: 'ADK', pids: [1], from: '2026-01-27', to: '2026-01-28', fromTime: '20:00', toTime: '23:40' } });
    expect([r.state.statuses[0].fromTime, r.state.statuses[0].toTime]).toEqual(['20:00', '23:40']);
  });
});

describe('P-137: «Παράταση» στο Ιστορικό', () => {
  const lv: Status = { id: 'lv', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-23', to: '2026-01-28' };
  const cmds = [{ type: 'LEAVE' as const, pids: [1], kind: 'Κανονική', from: '2026-01-23', to: '2026-02-02' }];
  it('με word: το Ιστορικό λέει «Παράταση»· χωρίς: «Διόρθωση» όπως πριν', () => {
    expect(run(world(lv), { t: 'replaceStatus', id: 'lv', cmds, word: 'Παράταση' }).text).toMatch(/^Παράταση: /);
    expect(run(world(lv), { t: 'replaceStatus', id: 'lv', cmds }).text).toMatch(/^Διόρθωση: /);
  });
});

describe('P-058: ο ήδη έτοιμος λόγος κίνησης «ΣΧΟΛΕΙΟ»', () => {
  it('δεν είναι βασικός λόγος· είναι δικός του λόγος που μένει σε δύναμη και μετρά ως Απόσπαση', () => {
    expect(MOVE_WHYS).not.toContain('ΣΧΟΛΕΙΟ');
    const row = listRows(undefined, 'moveWhys').find((r) => r.name === 'ΣΧΟΛΕΙΟ')!;
    expect([row.builtin, row.hidden, row.ready]).toEqual([false, false, true]);
    expect(moveStays('ΣΧΟΛΕΙΟ')).toBe(true);
    expect(moveChoice('ΣΧΟΛΕΙΟ')).toBe('allh');
    expect(apsMove({ type: 'APS', kind: 'ΣΧΟΛΕΙΟ' })).toBe('allh');
    expect(statusLbl({ type: 'APS', kind: 'ΣΧΟΛΕΙΟ' })).toBe('ΣΧΟΛΕΙΟ');
    expect(moveCode('ΣΧΟΛΕΙΟ')).toBe('ΣΧΟΛ');
    expect(moveStays('ΑΠΟΛΥΣΗ')).toBe(false);
  });
  it('μονάδα που ήδη χρησιμοποιεί την εφαρμογή (λίστες με δικούς της λόγους): τον έχει χωρίς αλλαγή αποθηκευμένων', () => {
    const lists = { moveWhys: { add: [{ name: 'ΝΟΣΗΛΕΙΑ', col: '-a' }] } };
    expect(listRows(lists, 'moveWhys').map((r) => r.name)).toEqual([...MOVE_WHYS, 'ΣΧΟΛΕΙΟ', 'ΔΙΑΘΕΣΗ', 'ΝΟΣΗΛΕΙΑ']);
    expect(listOf(lists, 'moveWhys')).toContain('ΣΧΟΛΕΙΟ');
    expect(lists.moveWhys.add).toHaveLength(1);
  });
  it('αν ο χρήστης το έκρυψε: δεν προσφέρεται, αλλά ό,τι έχει ήδη γραφτεί μένει όπως μετράει', () => {
    const lists = { moveWhys: { hide: ['ΣΧΟΛΕΙΟ'] } };
    expect(listOf(lists, 'moveWhys')).not.toContain('ΣΧΟΛΕΙΟ');
    expect(moveChoice('ΣΧΟΛΕΙΟ', lists)).toBe('allh');
  });
  it('αν ο χρήστης έχει δικό του «ΣΧΟΛΕΙΟ» (το άλλαξε): κερδίζει το δικό του, μία γραμμή', () => {
    const lists = { moveWhys: { add: [{ name: 'Σχολείο', col: '-' }] } };
    expect(listRows(lists, 'moveWhys').filter((r) => /σχολειο/i.test(r.name.normalize('NFD').replace(/\p{M}/gu, ''))).map((r) => r.ready)).toEqual([undefined]);
    expect(moveChoice('ΣΧΟΛΕΙΟ', lists)).toBe('-');
    expect(moveItem('ΣΧΟΛΕΙΟ', lists)?.name).toBe('Σχολείο');
  });
  it('άνθρωπος σε ΣΧΟΛΕΙΟ μένει στη δύναμη, απών, και μετρά στη στήλη της Απόσπασης της ΗΚΑΙ', () => {
    const s = world({ id: 'sc', pid: 3, type: 'APS', kind: 'ΣΧΟΛΕΙΟ', from: '2026-01-27', to: '2026-01-31' });
    expect(hkaiCounts(s, '2026-01-29').cols.allh.map((p) => p.id)).toEqual([3]);
  });
});

describe('P-105 c: «Σήμερα» δείχνει μία γραμμή για νοσοκομείο χωρίς λήξη', () => {
  it('το ανοιχτό νοσοκομείο (έως = σήμερα) δεν είναι «λήγει σήμερα»· το κανονικό που λήγει σήμερα είναι', () => {
    const s = world(NOS, { id: 'e', pid: 2, type: 'EY', from: '2026-01-27', to: TODAY });
    const pm = new Map(s.people.map((p) => [p.id, p]));
    const r = scanRecords(s, pm, TODAY, '2026-01-30');
    expect(r.ending.map((x) => x.id)).toEqual(['e']);
  });
});
