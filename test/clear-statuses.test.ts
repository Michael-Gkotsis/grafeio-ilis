// «Σβήσε καταστάσεις και άδειες» of Στρατιώτες › «Ημερολόγιο μήνα» (command `clearStatuses`).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { clearableIn } from '../src/core/statuses/clearable';
import { LEAVE_AWAY_NO_COL } from '../src/shared/ranks';
import { fakeState } from './fixtures';

let seq = 0;
const exec = (s: AppState, c: Command) => apply(s, c, { today: '2026-11-10', newId: () => 'c' + ++seq });
const run = (s: AppState, c: Command) => exec(s, c).state;
const leave = (s: AppState, pid: number, from: string, to: string) =>
  run(s, { t: 'declare', cmd: { type: 'LEAVE', pids: [pid], from, to } });
const span = (s: AppState, pid: number) =>
  s.statuses.filter((x) => x.pid === pid).map((x) => [x.type, x.from, x.to, !!x.open]);

describe('clearStatuses', () => {
  it('σβήνει μια άδεια ολόκληρη, με μία αναίρεση', () => {
    const s = leave(fakeState(6), 2, '2026-11-16', '2026-11-18');
    const r = exec(s, { t: 'clearStatuses', pid: 2, from: '2026-11-16', to: '2026-11-18' });
    expect(r.state.statuses.filter((x) => x.pid === 2)).toEqual([]);
    expect(r.text).toMatch(/Σβήστηκαν/);
  });
  it('κόβει μόνο τις μέρες που διάλεξες: οι μέρες πριν και μετά μένουν', () => {
    const s = leave(fakeState(6), 2, '2026-11-16', '2026-11-22');
    const n = run(s, { t: 'clearStatuses', pid: 2, from: '2026-11-18', to: '2026-11-19' });
    expect(span(n, 2)).toEqual([
      ['LEAVE', '2026-11-16', '2026-11-17', false],
      ['LEAVE', '2026-11-20', '2026-11-22', false],
    ]);
    expect(new Set(n.statuses.map((x) => x.id)).size).toBe(n.statuses.length);
  });
  it('μια νοσηλεία χωρίς λήξη μένει ανοιχτή μετά τις μέρες που σβήστηκαν', () => {
    const s = run(fakeState(6), {
      t: 'declare',
      cmd: { type: 'NOS', pids: [2], from: '2026-11-16', to: '2026-11-16', open: true },
    });
    const n = run(s, { t: 'clearStatuses', pid: 2, from: '2026-11-18', to: '2026-11-19' });
    const rows = span(n, 2);
    expect(rows[0]).toEqual(['NOS', '2026-11-16', '2026-11-17', false]);
    expect(rows[1]).toEqual(['NOS', '2026-11-20', rows[1][2], true]);
  });
  it('δεν αγγίζει έξοδο, άλλον στρατιώτη ή μέρες εκτός', () => {
    let s = leave(fakeState(6), 2, '2026-11-16', '2026-11-18');
    s = leave(s, 3, '2026-11-16', '2026-11-18');
    s = run(s, { t: 'outs', date: '2026-11-17', changes: [{ pid: 4, from: null, to: 'OUT' }] });
    expect(clearableIn(s, 2, '2026-11-20', '2026-11-21')).toEqual([]);
    expect(() => exec(s, { t: 'clearStatuses', pid: 2, from: '2026-11-20', to: '2026-11-21' })).toThrow(/Δεν υπάρχει/);
    const n = run(s, { t: 'clearStatuses', pid: 2, from: '2026-11-16', to: '2026-11-18' });
    expect(span(n, 3).length).toBe(1);
    expect(n.statuses.some((x) => x.pid === 4 && x.type === 'OUT')).toBe(true);
  });
  it('κόβει ποινή (χωρίς το πλήθος ημερών) και τη γράφει στο αρχείο Ποινές', () => {
    const s = run(fakeState(6), {
      t: 'declare',
      cmd: { type: 'PUN', pids: [2], from: '2026-11-16', to: '2026-11-20', kind: 'Κράτηση' },
    });
    const r = exec(s, { t: 'clearStatuses', pid: 2, from: '2026-11-18', to: '2026-11-18' });
    expect(span(r.state, 2)).toEqual([
      ['PUN', '2026-11-16', '2026-11-17', false],
      ['PUN', '2026-11-19', '2026-11-20', false],
    ]);
    expect(r.files).toContain('Ποινές');
  });
  describe('λόγος κίνησης που κρατά σε δύναμη', () => {
    const mk = (back?: string): AppState => {
      let s = run(fakeState(5), { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
      s = run(s, {
        t: 'setSettings',
        settings: {
          lists: { ...(s.settings.lists || {}), moveWhys: { add: [{ name: 'ΣΧΟΛΕΙΟ', col: LEAVE_AWAY_NO_COL }] } },
        },
        text: 'λόγοι',
      });
      return run(s, { t: 'addMove', pid: 1, dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: '2026-11-16', ...(back ? { back } : {}) });
    };
    const moves = (s: AppState) => s.people.find((p) => p.id === 1)!.moves || [];
    it('σβήνεται ολόκληρος: φεύγει και η κίνηση', () => {
      const s = run(mk('2026-11-20'), { t: 'clearStatuses', pid: 1, from: '2026-11-10', to: '2026-11-30' });
      expect(s.statuses.filter((x) => x.pid === 1)).toEqual([]);
      expect(moves(s)).toEqual([]);
    });
    it('κόβεται στη μέση: η πρώτη κίνηση γυρνά τη μέρα του κοψίματος, η δεύτερη κρατά την παλιά επιστροφή', () => {
      const s = run(mk('2026-11-25'), { t: 'clearStatuses', pid: 1, from: '2026-11-18', to: '2026-11-19' });
      expect(span(s, 1)).toEqual([
        ['APS', '2026-11-16', '2026-11-17', false],
        ['APS', '2026-11-20', '2026-11-24', false],
      ]);
      const out = moves(s).filter((m) => m.dir === 'out');
      expect(out.map((m) => [m.on, m.back])).toEqual([
        ['2026-11-16', '2026-11-18'],
        ['2026-11-20', '2026-11-25'],
      ]);
      expect(out.map((m) => m.st)).toEqual(s.statuses.map((x) => x.id));
      expect(
        moves(s)
          .filter((m) => m.dir === 'in')
          .map((m) => m.on)
          .sort(),
      ).toEqual(['2026-11-18', '2026-11-25']);
    });
    it('κόβεται η αρχή: η κίνηση ξεκινά μετά το κόψιμο και μένει ανοιχτή', () => {
      const s = run(mk(), { t: 'clearStatuses', pid: 1, from: '2026-11-10', to: '2026-11-17' });
      expect(moves(s).map((m) => [m.dir, m.on])).toEqual([['out', '2026-11-18']]);
      expect(s.statuses.find((x) => x.pid === 1)).toMatchObject({ from: '2026-11-18', open: true });
    });
  });
});
