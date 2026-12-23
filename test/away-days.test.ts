// biome-ignore-all format: dense test code, one line per check
// ΦΕΚ step 4, απόσπαση and διάθεση (ν. 5265/2026, άρθρο 258): days, limits, rows of «Λήξεις», the ready reason. Only made-up names.
import { describe, expect, it } from 'vitest';
import { fakeState } from './fixtures';
import { endsOf } from '../src/core/ends/ends';
import { awayCountOf, awayKindOf, awayUsed, reachDay } from '../src/core/statuses/awayDays';
import { itemKey, listRows, listOf } from '../src/core/people/ranks';
import { rowAction, whatText } from '../src/renderer/pages/ends/model/view';
import { apply } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';

const TODAY = '2026-12-23';
const CTX = () => ({ today: TODAY, newId: () => 'n' + ++seq });
let seq = 0;
const aps = (id: string, from: string, to: string, more: Partial<Status> = {}): Status => ({ id, pid: 1, type: 'APS', from, to, ...more }) as Status;
const world = (...statuses: Status[]): AppState => {
  const s = fakeState(6);
  s.statuses = statuses;
  return s;
};
const man = (s: AppState) => s.people.find((p) => p.id === 1)!;
const used = (s: AppState, kind: 'aps' | 'dia' = 'aps') => { const c = awayCountOf(s, man(s), kind); return awayUsed(c.before, c.records, TODAY); };
const awayRows = (s: AppState, days = 30) => endsOf(s, TODAY, days).filter((r) => r.refs.some((x) => x.t === 'away'));

describe('μέρες απόσπασης και διάθεσης', () => {
  it('όσα αγγίζονται ή πέφτουν μαζί μετρούν μία φορά, χρόνια μακριά προστίθενται', () => {
    const s = world(aps('a', '2025-01-01', '2025-01-10'), aps('b', '2025-01-08', '2025-01-12'), aps('c', '2025-01-13', '2025-01-14'), aps('d', '2026-03-01', '2026-03-05'));
    expect(used(s)).toBe(14 + 5);
  });
  it('οι μέρες πριν έρθει μετρούν, ανοιχτή ως σήμερα, εκκρεμής και ΣΧΟΛΕΙΟ όχι', () => {
    const s = world(aps('a', '2026-12-14', '2026-12-14', { open: true }), aps('b', '2026-01-01', '2026-01-30', { kind: 'ΣΧΟΛΕΙΟ' }), aps('c', '2026-02-01', '2026-02-09', { pending: true }));
    s.people = s.people.map((p) => (p.id === 1 ? { ...p, leaveBefore: { 'away:aps': 3, 'away:dia': 2 } } : p));
    expect(used(s)).toBe(3 + 10);
    expect(used(s, 'dia')).toBe(2);
    expect(awayKindOf(aps('x', '2026-01-01', '2026-01-02', { kind: 'Διάθεση' }))).toBe('dia');
    expect(awayKindOf(aps('x', '2026-01-01', '2026-01-02', { kind: 'απόσπαση' }))).toBe('aps');
    expect(awayKindOf(aps('x', '2026-01-01', '2026-01-02', { kind: 'ΣΧΟΛΕΙΟ' }))).toBeNull();
  });
  it('η μέρα του ορίου', () => {
    expect(reachDay(0, [{ from: '2026-12-01', to: '2026-12-01', open: true }], 15)).toBe('2026-12-15');
    expect(reachDay(40, [{ from: '2026-12-01', to: '2026-12-31' }], 45)).toBe('2026-12-05');
    expect(reachDay(45, [{ from: '2026-12-01', to: '2026-12-31' }], 45)).toBeNull();
    expect(reachDay(0, [{ from: '2026-12-01', to: '2026-12-10' }], 45)).toBeNull();
  });
});

describe('«Λήξεις»', () => {
  // from 16/11 the 45th day is 30/12
  const open = () => world(aps('a', '2026-11-16', '2026-11-16', { open: true }));
  it('γραμμή τη μέρα που φτάνει το όριο, με «Επιστροφή…»', () => {
    const [r] = awayRows(open());
    expect([r.kind, r.day, whatText(r), r.warnDays, r.late]).toEqual(['move', '2026-12-30', 'Απόσπαση · 45 από 45 μέρες', 7, false]);
    expect(rowAction(r)).toMatchObject({ t: 'return', pid: 1, id: 'a', label: 'Επιστροφή…' });
  });
  it('αν λήγει ως την ίδια τη μέρα του ορίου, φτάνει η κανονική γραμμή', () => {
    const s = world(aps('a', '2026-11-16', '2026-12-30'));
    expect(awayRows(s)).toEqual([]);
    expect(endsOf(s, TODAY, 30).filter((r) => r.kind === 'move')).toHaveLength(1);
  });
  it('αν συνεχίζει μετά το όριο, δύο διαφορετικά πράγματα', () => {
    const s = world(aps('a', '2026-11-16', '2027-01-10'));
    expect(awayRows(s)).toHaveLength(1);
    expect(endsOf(s, TODAY, 30).filter((r) => r.kind === 'move')).toHaveLength(2);
  });
  it('πέρασε το όριο και λείπει σήμερα: αργοπορημένη', () => {
    const s = world(aps('a', '2026-11-02', '2026-11-02', { open: true }));
    const [r] = awayRows(s);
    expect([r.late, whatText(r), r.day]).toEqual([true, 'Απόσπαση · 52 μέρες, όριο 45', '2026-12-16']);
  });
  it('πέρασε το όριο αλλά γύρισε: τίποτα', () => {
    expect(awayRows(world(aps('a', '2026-01-01', '2026-03-31')))).toEqual([]);
  });
  it('με απόφαση το όριο πάει στις 60', () => {
    const s = world(aps('a', '2026-11-16', '2026-11-16', { open: true, more: true }));
    expect(awayRows(s)[0]).toMatchObject({ day: '2027-01-14', what: 'Απόσπαση · 60 από 60 μέρες' });
  });
  it('διάθεση: 15 μέρες, 5 μέρες πριν· ο αριθμός του χρήστη κερδίζει', () => {
    const s = world(aps('a', '2026-12-14', '2026-12-14', { open: true, kind: 'ΔΙΑΘΕΣΗ' }));
    expect(awayRows(s)[0]).toMatchObject({ day: '2026-12-28', what: 'Διάθεση · 15 από 15 μέρες', warnDays: 5 });
    s.settings = { ...s.settings, endDays: { items: { move: { ΔΙΑΘΕΣΗ: 2 } } } };
    expect(awayRows(s)[0].warnDays).toBe(2);
  });
  it('ΕΠΟΠ και ΟΒΑ: καμία γραμμή', () => {
    for (const origin of ['ΕΠΟΠ', 'ΟΒΑ']) {
      const s = open();
      s.people = s.people.map((p) => (p.id === 1 ? { ...p, origin } : p));
      expect(awayRows(s)).toEqual([]);
    }
  });
});

describe('ο λόγος «ΔΙΑΘΕΣΗ» και το σημάδι', () => {
  it('έτοιμος λόγος· δικός μου με το ίδιο όνομα κερδίζει· «Απόκρυψη»', () => {
    const names = (l: Parameters<typeof listRows>[0]) => listOf(l, 'moveWhys') as unknown as string[];
    expect(names(undefined)).toContain('ΔΙΑΘΕΣΗ');
    const own = { moveWhys: { add: [{ name: 'Διάθεση', col: 'allh', code: 'ΔΔ' }] } };
    expect(listRows(own, 'moveWhys').filter((r) => itemKey(r.name) === itemKey('ΔΙΑΘΕΣΗ'))).toMatchObject([{ code: 'ΔΔ' }]);
    expect(names({ moveWhys: { hide: ['ΔΙΑΘΕΣΗ'] } })).not.toContain('ΔΙΑΘΕΣΗ');
  });
  it('addMove με απόφαση: ΜΙΑ εντολή γράφει το σημάδι (απόσπαση και διάθεση)', () => {
    for (const why of ['ΑΠΟΣΠΑΣΗ', 'ΔΙΑΘΕΣΗ']) {
      const s = world();
      s.settings = { ...s.settings, mode: 'unit' };
      const r = apply(s, { t: 'addMove', pid: 1, dir: 'out', why, on: TODAY, more: true }, CTX());
      expect(r.state.statuses).toMatchObject([{ type: 'APS', more: true }]);
    }
  });
  it('declare: μόνο η απόσπαση παίρνει το σημάδι', () => {
    const r = apply(world(), { t: 'declare', cmd: { type: 'APS', pids: [1], from: TODAY, to: TODAY, more: true } }, CTX());
    expect(r.state.statuses[0].more).toBe(true);
    const l = apply(world(), { t: 'declare', cmd: { type: 'LEAVE', kind: 'Κανονική', pids: [1], from: TODAY, to: TODAY, more: true } }, CTX());
    expect(l.state.statuses[0].more).toBeUndefined();
  });
  it('η δήλωση ΔΙΑΘΕΣΗ γράφεται στις «Κινήσεις», όχι στα «Ιατρικά»', () => {
    const cmd = { t: 'declare' as const, cmd: { type: 'APS' as const, kind: 'ΔΙΑΘΕΣΗ', pids: [1], from: TODAY, to: '2026-12-30' } };
    expect(apply(world(), cmd, CTX()).files).toContain('Κινήσεις');
    expect(apply(world(), cmd, CTX()).files).not.toContain('Ιατρικά');
  });
});
