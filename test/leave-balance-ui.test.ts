// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// G1 part 3, mockup 4: the block «Άδειες» of the soldier card, tab «Διοικητικά». Rows and words, the ΤΑΠ «δώσε N ως dd/mm»,
// «Άλλαξε» saves ONE updatePerson, a read-only office shows numbers only. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { leaveBlock } from '../src/renderer/widgets/person-sheet/model/leaveBlock';
import { LeaveBlock } from '../src/renderer/widgets/person-sheet/ui/LeaveBlock';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-05-20';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const world = (border = false): AppState => {
  const s = fakeState(6);
  s.people = s.people.map((p) => (p.id === 1 ? { ...p, enlist: '2026-01-16', inOn: '2026-01-16' } : p));
  s.statuses = [{ id: 'k1', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-03-01', to: '2026-03-04' } as Status];
  if (border) s.settings = { ...s.settings, border: { from: '2026-01-01' } };
  return s;
};

describe('leaveBlock (words)', () => {
  it('Κανονική: «Πήρε 4 από … · μένουν …» με μπάρα· το κοινό όριο· οι γραμμές πεδίων', () => {
    const s = world();
    const d = leaveBlock(s, s.people.find((p) => p.id === 1)!, TODAY);
    const kan = d.rows.find((r) => r.name === 'Κανονική')!;
    expect(kan.text).toMatch(/^Πήρε 4 από \d+ · μένουν \d+( · σε όλη τη θητεία \d+)?$/);
    expect(kan.share).toBeGreaterThan(0);
    expect(d.common?.text).toMatch(/^4 από 36 · μένουν 32$/);
    expect(d.fields.map((f) => f.label)).toEqual(['Πήρε πριν έρθει', 'Πάνω από το όριο']);
    expect(d.fields[1].text).toBe('Δεν μπορεί να περάσει το όριο');
  });
  it('νέος στρατιώτης: «0 από 0» λέει και όλη τη θητεία, για να μη μοιάζει χωρίς δικαίωμα', () => {
    const s = world();
    const p = { ...s.people.find((x) => x.id === 1)!, enlist: '2026-05-02', inOn: '2026-05-02' };
    const kan = leaveBlock({ ...s, statuses: [] }, p, TODAY).rows.find((r) => r.name === 'Κανονική')!;
    expect(kan.text).toMatch(/^Πήρε 0 από 0 · μένουν 0 · σε όλη τη θητεία [1-9]\d*$/);
  });
  it('ΤΑΠ με παραμεθόριο: μήνες και «δώσε N ως dd/mm»· μόνιμος κάτοικος: χωρίς ΤΑΠ', () => {
    const s = world(true);
    const p = s.people.find((x) => x.id === 1)!;
    const tap = leaveBlock(s, p, TODAY).rows.find((r) => r.name === 'ΤΑΠ')!;
    expect(tap.text).toMatch(/στην παραμεθόριο\)/);
    expect(tap.text).toMatch(/δώσε \d+ ως \d{2}\/\d{2}/);
    const late = leaveBlock(s, p, '2026-12-20').rows.find((r) => r.name === 'ΤΑΠ')!;
    expect(late.text).toMatch(/δώσε \d+ \(έπρεπε ως \d{2}\/\d{2}\)$/);
    const res = leaveBlock(s, { ...p, resident: true }, TODAY).rows.find((r) => r.name === 'ΤΑΠ')!;
    expect(res.text).toContain('χωρίς ΤΑΠ');
    expect(leaveBlock(s, p, TODAY).fields[0].label).toBe('Παραμεθόριος');
  });
});

async function mount(state: AppState, scope?: Partial<ScopeValue>) {
  const cmds: Command[] = [];
  let cur = state;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const paint = async () => act(async () => {
    const store = { state: cur, today: TODAY, tomorrow: '2026-05-21', refresh: async () => {}, boot: { templates: [] },
      run: async (c: Command) => { cmds.push(c); cur = apply(cur, c, { today: TODAY, newId: () => 'n1' }).state; await paint(); return true; },
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }) } as unknown as StoreValue;
    const sv = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {}, ...scope } as ScopeValue;
    root!.render(React.createElement(ScopeCtx.Provider, { value: sv }, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(LeaveBlock, { p: cur.people.find((p) => p.id === 1)! }))));
  });
  await paint();
  return { cmds, get: () => cur };
}
const btn = (re: RegExp) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => re.test(x.textContent || ''));

describe('LeaveBlock (screen)', () => {
  it('«Άλλαξε»: μέρες πριν και άδεια ορίου, ΜΙΑ εντολή updatePerson', async () => {
    const { cmds, get } = await mount(world());
    expect(document.querySelector('.lvb')!.textContent).toContain('Κανονική');
    await act(async () => { btn(/^Άλλαξε/)!.click(); });
    const box = document.querySelector<HTMLInputElement>('input[id^="lvf-k"]')!;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { set.call(box, '3'); box.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { btn(/^Αποθήκευση/)!.click(); });
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ t: 'updatePerson' });
    expect(Object.values(get().people.find((p) => p.id === 1)!.leaveBefore || {})).toContain(3);
  });
  it('ΤΑΠ/παραμεθόριος: το παράθυρο έχει «Μόνιμος κάτοικος» μόνο με παραμεθόριο', async () => {
    await mount(world());
    await act(async () => { btn(/^Άλλαξε/)!.click(); });
    expect(document.body.textContent).not.toContain('Μόνιμος κάτοικος της περιοχής');
    act(() => root!.unmount()); host?.remove(); root = null; host = null;
    await mount(world(true));
    await act(async () => { btn(/^Άλλαξε/)!.click(); });
    expect(document.body.textContent).toContain('Μόνιμος κάτοικος της περιοχής');
  });
  it('γραφείο μόνο για ανάγνωση: οι αριθμοί φαίνονται, το «Άλλαξε» όχι', async () => {
    await mount(world(), { office: { id: 'x1', name: 'Δοκιμή' } as never, all: null });
    expect(document.querySelector('.lvb')!.textContent).toContain('Πήρε 4 από');
    expect(btn(/^Άλλαξε/)).toBeUndefined();
  });
});
