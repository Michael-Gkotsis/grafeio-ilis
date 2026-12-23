// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// G2 part 5: the exact discharge day on the soldier card (Κατάταξη, Θητεία, Απόλυση, the hand day), the «Λήξεις» row (once),
// the job «Απολύονται αύριο», «Απόλυση ΕΣΣΟ» with each man's own day (and the old one-day way), the Έντυπα column and the
// Αναλύσεις field. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Person, Status } from '../src/shared/domain';
import { dow } from '../src/core/lib/dates';
import { endsOf } from '../src/core/ends/ends';
import { fieldValue } from '../src/core/reports/fieldValue';
import { personFacts } from '../src/core/analytics/personFields';
import { dischargeBlock, serveDraft, servePerson } from '../src/renderer/widgets/person-sheet/model/dischargeBlock';
import { DischargeBlock } from '../src/renderer/widgets/person-sheet/ui/DischargeBlock';
import { DischargeDialog } from '../src/renderer/features/unit-moves/ui/DischargeDialog';
import { endJobs } from '../src/renderer/pages/today/model/endJobs';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const CTX = { today: TODAY, newId: (() => { let n = 0; return () => 'm' + ++n; })() };
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

/** Men 1 and 3 enlisted 16/01 for 9 months: discharge 16/10. Man 2 too, but 3 days of λιποταξία: 19/10. */
const world = (unit = true): AppState => {
  const s = fakeState(6);
  const base = { enlist: '2026-01-16', serve: 9 as const, essos: '2026 Α΄' };
  s.people = s.people.map((p) => (p.id === 1 || p.id === 2 || p.id === 3 ? { ...p, ...base } : p));
  s.statuses = [{ id: 'l1', pid: 2, type: 'LIP', from: '2026-05-01', to: '2026-05-03' } as Status];
  if (unit) s.settings = { ...s.settings, mode: 'unit' };
  return s;
};
const man = (s: AppState, id: number): Person => s.people.find((p) => p.id === id)!;

describe('η καρτέλα: Θητεία και απόλυση', () => {
  it('Κατάταξη, Θητεία, Απόλυση με μέρα εβδομάδας και «αύριο»', () => {
    const s = world();
    const d = dischargeBlock(s, man(s, 1), TODAY);
    expect(d.enlist).toBe('16/01/2026');
    expect(d.serve).toBe('9 μήνες');
    expect(d.day).toMatchObject({ text: dow('2026-10-16') + ' 16/10/2026', left: 'αύριο', hand: false });
    expect(d.day!.why[0]).toBe('16/01/2026 + 9 μήνες');
    const lip = dischargeBlock(s, man(s, 2), TODAY);
    expect(lip.day!.text).toContain('19/10/2026');
    expect(lip.day!.why.join(' ')).toContain('+ 3 μέρες απουσίας');
  });
  it('χωρίς κατάταξη στην καρτέλα: η ΕΣΣΟ της σειράς· χωρίς κανένα: η γραμμή «περίπου»', () => {
    const s = world();
    const p = { ...man(s, 1) } as Person; delete p.enlist;
    expect(dischargeBlock(s, p, TODAY).enlist).toMatch(/^\d\d\/\d\d\/\d{4} \(από την ΕΣΣΟ 2026 Α΄\)$/);
    const none = { ...man(s, 1) } as Person; delete none.enlist; delete (none as Partial<Person>).essos;
    const d = dischargeBlock(s, none, TODAY);
    expect(d.day).toBeNull();
    expect(d.enlist).toBe('');
  });
  it('μέρα με το χέρι: θέλει λόγο· ο λόγος φαίνεται· «Σβήσε» την βγάζει· 12 μήνες δεν γράφει κλειδί', () => {
    const s = world();
    const p = man(s, 1);
    const d = { ...serveDraft(p), hand: '2026-10-20' as const };
    expect(servePerson(p, d)).toMatchObject({ ok: false });
    const ok = servePerson(p, { ...d, why: 'Αναβολή' });
    expect(ok.ok && ok.person.dischargeFix).toEqual({ on: '2026-10-20', why: 'Αναβολή' });
    const withHand = { ...s, people: s.people.map((x) => (x.id === 1 ? (ok as { person: Person }).person : x)) };
    const b = dischargeBlock(withHand, man(withHand, 1), TODAY);
    expect(b.day).toMatchObject({ hand: true, left: 'σε 5 μέρες' });
    expect(b.day!.why[0]).toBe('Μέρα που γράφτηκε με το χέρι (Αναβολή)');
    const cleared = servePerson(man(withHand, 1), { ...serveDraft(man(withHand, 1)), hand: '', why: '' });
    expect(cleared.ok && 'dischargeFix' in cleared.person).toBe(false);
    const twelve = servePerson(p, { ...serveDraft(p), serve: 12 });
    expect(twelve.ok && 'serve' in twelve.person).toBe(false);
  });
  it('«Άλλαξε» → «Αποθήκευση»: ΜΙΑ εντολή updatePerson', async () => {
    const cmds: Command[] = [];
    let cur = world();
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const paint = async () => act(async () => {
      const store = { state: cur, today: TODAY, tomorrow: '2026-10-16', refresh: async () => {}, boot: { templates: [] },
        run: async (c: Command) => { cmds.push(c); cur = apply(cur, c, CTX).state; await paint(); return true; },
        undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }) } as unknown as StoreValue;
      const sv = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} } as unknown as ScopeValue;
      root!.render(React.createElement(ScopeCtx.Provider, { value: sv }, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(DischargeBlock, { p: cur.people.find((p) => p.id === 1)! }))));
    });
    await paint();
    expect(document.querySelector('.lvb')!.textContent).toContain('16/10/2026');
    const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));
    await act(async () => { btn(/^Άλλαξε/)!.click(); });
    await act(async () => { document.querySelector<HTMLButtonElement>('#sv-serve')!.click(); });
    await act(async () => { [...document.querySelectorAll<HTMLElement>('.ui-dd__pop [role="option"]')].find((x) => /^8 μήνες/.test(x.textContent || ''))!.click(); });
    await act(async () => { btn(/^Αποθήκευση/)!.click(); });
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ t: 'updatePerson' });
    expect(man(cur, 1).serve).toBe(8);
    expect(document.querySelector('.lvb')!.textContent).toContain('8 μήνες');
  });
});

describe('«Λήξεις» και «Σήμερα»', () => {
  const rows = (s: AppState) => endsOf(s, TODAY, 30).filter((r) => r.kind === 'discharge');
  it('μία γραμμή για κάθε μέρα με τα ονόματα· ο ακριβής μήνας έξω από το φάσμα δεν μπαίνει', () => {
    const r = rows(world());
    expect(r.map((x) => x.day)).toEqual(['2026-10-16', '2026-10-19']);
    expect(r[0].who.map((w) => w.id)).toEqual([1, 3]);
    expect(r[0].what).toBe(dow('2026-10-16') + ' 16/10');
    expect(r[0].warnDays).toBe(30);
  });
  it('χωρίς Λειτουργία μονάδας δεν υπάρχει γραμμή', () => {
    expect(rows(world(false))).toEqual([]);
  });
  it('με προγραμματισμένη κίνηση ΑΠΟΛΥΣΗ ο άνδρας φαίνεται ΜΙΑ φορά (η γραμμή της κίνησης)', () => {
    const s = apply(world(), { t: 'dischargeEsso', esso: '2026 Α΄', on: '2026-10-16', pids: [1] }, CTX).state;
    const all = endsOf(s, TODAY, 30);
    expect(all.filter((r) => r.who.some((w) => w.id === 1))).toHaveLength(1);
    expect(all.find((r) => r.who.some((w) => w.id === 1))!.kind).toBe('esso');
    expect(rows(s).flatMap((r) => r.who.map((w) => w.id))).toEqual([3, 2]);
  });
  it('η δουλειά «Απολύονται αύριο: N» την προηγούμενη μέρα· όχι «Λήγουν ως…»', () => {
    const s = world();
    const jobs = endJobs(endsOf(s, TODAY, 30), s.settings, { go() {} } as never);
    expect(jobs.map((j) => j.key)).toEqual(['dischargeTomorrow']);
    expect(jobs[0].title).toBe('Απολύονται αύριο: 2');
    expect(endJobs(endsOf(s, '2026-10-10', 30), s.settings, { go() {} } as never)).toEqual([]);
  });
});

describe('«Απόλυση ΕΣΣΟ»: κάθε άνδρας τη δική του μέρα', () => {
  const cmd = { t: 'dischargeEsso' as const, esso: '2026 Α΄', on: '2026-10-16', pids: [1, 2, 3] };
  it('με `days`: κάθε κίνηση στη μέρα του και το κείμενο το λέει', () => {
    const r = apply(world(), { ...cmd, days: { 1: '2026-10-16', 2: '2026-10-19', 3: '2026-10-16' } }, CTX);
    expect(r.state.people.filter((p) => [1, 2, 3].includes(p.id)).map((p) => p.moves![0].on)).toEqual(['2026-10-16', '2026-10-19', '2026-10-16']);
    expect(r.text).toContain('ο καθένας τη δική του μέρα (16/10, 19/10)');
    expect(() => apply(world(), { ...cmd, days: { 1: 'x' } }, CTX)).toThrow();
  });
  it('χωρίς `days`: όπως πριν, όλοι τη μέρα `on`', () => {
    const r = apply(world(), cmd, CTX);
    expect(r.state.people.filter((p) => [1, 2, 3].includes(p.id)).map((p) => p.moves![0].on)).toEqual(['2026-10-16', '2026-10-16', '2026-10-16']);
    expect(r.text).toContain('εκτός δύναμης στις 16/10');
  });
  it('το παράθυρο: ομάδες ανά μέρα, προεπιλογή «δική του μέρα», και ο παλιός τρόπος', async () => {
    const cmds: Command[] = [];
    const s = world();
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const store = { state: s, today: TODAY, tomorrow: '2026-10-16', refresh: async () => {}, boot: { templates: [] },
      run: async (c: Command) => { cmds.push(c); return true; },
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }) } as unknown as StoreValue;
    await act(async () => { root!.render(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(DischargeDialog, { esso: '2026 Α΄', onClose() {} }))); });
    expect(document.getElementById('ds-groups')!.textContent).toMatch(/^16\/10\/\d{4}: 2 · 19\/10\/\d{4}: 1 \(απουσίες\)$/);
    const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));
    await act(async () => { btn(/^Απόλυση 3/)!.click(); });
    expect(cmds[0]).toMatchObject({ t: 'dischargeEsso', esso: '2026 Α΄', on: '2026-10-16', pids: [1, 2, 3], days: { 1: '2026-10-16', 2: '2026-10-19', 3: '2026-10-16' } });
    await act(async () => { btn(/^Όλοι την ίδια μέρα/)!.click(); });
    expect(document.getElementById('ds-on')).not.toBeNull();
    await act(async () => { btn(/^Απόλυση 3/)!.click(); });
    expect(cmds[1]).toEqual({ t: 'dischargeEsso', esso: '2026 Α΄', on: expect.any(String), pids: [1, 2, 3] });
    expect('days' in cmds[1]).toBe(false);
  });
});

describe('Έντυπα και Αναλύσεις', () => {
  it('η στήλη «Ημερομηνία απόλυσης» dd/mm/yyyy· κενή εκτός μονάδας· η παλιά στήλη του μήνα μένει', () => {
    const s = world();
    expect(fieldValue(s, 'people', man(s, 1), 'dischDay', 0, TODAY)).toBe('16/10/2026');
    expect(fieldValue(s, 'people', man(s, 1), 'disch', 0, TODAY)).not.toBe('');
    const plain = world(false);
    expect(fieldValue(plain, 'people', man(plain, 1), 'dischDay', 0, TODAY)).toBe('');
  });
  it('το πεδίο ημερομηνίας των Αναλύσεων είναι ISO· κενό εκτός μονάδας', () => {
    expect(personFacts(world(), man(world(), 2)).dischDay).toBe('2026-10-19');
    expect(personFacts(world(false), man(world(false), 2)).dischDay).toBeNull();
  });
});
