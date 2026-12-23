// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.5 on the screen: the declaration asks «Κλείσε το νοσοκομείο…» (P-257), names every day with an out (P-237), keeps a wrong «Έως»
// red with the button closed (P-053), «Παράταση…» (P-137), the status search finds «ΣΧΟΛΕΙΟ» (P-058). Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, Status } from '../src/shared/domain';
import { NavCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { Select, ToastProvider } from '../src/renderer/shared/ui';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';
import { StatusFixDialog } from '../src/renderer/features/fix-status';
import { StatusDialog } from '../src/renderer/features/cadre-edit/ui/StatusDialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-01-29';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const world = (...st: Status[]): AppState => { const s = fakeState(8); s.statuses = st; return s; };
const NOS: Status = { id: 'nos', pid: 1, type: 'NOS', from: '2026-01-27', to: TODAY, open: true };
interface Seen { cmds: Command[]; declared: Record<string, unknown>[] }
async function mount(el: React.ReactElement, state: AppState, seen: Seen) {
  let id = 0;
  const store = {
    state, today: TODAY, tomorrow: '2026-01-30', refresh: async () => {}, boot: { templates: [] },
    run: async (c: Command) => { seen.cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n' + ++id }).state; },
    undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
  } as unknown as StoreValue;
  const nav = { view: 'statuses', params: {}, go() {}, set() {}, declare: (d: Record<string, unknown>) => { seen.declared.push(d); }, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(StoreCtx.Provider, { value: store }, el)))); });
}
const seen = (): Seen => ({ cmds: [], declared: [] });
const dlg = () => document.querySelector('.ui-dialog') as HTMLElement;
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('.ui-dialog button')];
const press = async (re: RegExp) => { const b = buttons().find((x) => re.test(x.textContent || ''))!; await act(async () => { b.click(); }); };
const decl = (initial: Record<string, unknown>) => React.createElement(DeclareStatusDialog, { initial: initial as never, onClose() {} });
const SICK = { pids: [1], type: 'SICK', from: '2026-01-28', to: '2026-02-02', fromTime: '15:00' };

describe('P-257: νέα απουσία πάνω από ανοιχτό νοσοκομείο', () => {
  it('η πρώτη επιλογή είναι «Κλείσε το νοσοκομείο στις 28/01 15:00» (επιλεγμένη), μετά τα δύο «Κράτα και τα δύο»', async () => {
    const s = seen();
    await mount(decl(SICK), world(NOS), s);
    await press(/^Συνέχεια/);
    const opts = [...document.querySelectorAll('.overlap-pick__opt')].map((x) => x.querySelector('b')!.textContent);
    expect(opts).toEqual(['Κλείσε το νοσοκομείο στις 28/01 15:00', 'Κράτα και τα δύο · φαίνεται η Αναρρωτική', 'Κράτα και τα δύο · φαίνεται το Νοσοκομείο']);
    expect(document.querySelector('.overlap-pick__opt--on b')!.textContent).toMatch(/^Κλείσε το νοσοκομείο/);
    expect(dlg().textContent).toContain('Νοσοκομείο από 27/01 χωρίς λήξη');
    expect(dlg().textContent).toContain('Έχει ήδη Νοσοκομείο από 27/01 (χωρίς λήξη)');
  });
  it('Συνέχεια, Αποθήκευση: ΜΙΑ εντολή declare με το κλείσιμο (μία αναίρεση)', async () => {
    const s = seen();
    await mount(decl(SICK), world(NOS), s);
    await press(/^Συνέχεια/); await press(/^Συνέχεια/);
    expect(dlg().textContent).toContain('Το νοσοκομείο κλείνει στις 28/01 15:00');
    await press(/^Αποθήκευση/);
    expect(s.cmds).toHaveLength(1);
    const c = s.cmds[0];
    if (c.t !== 'declare') throw new Error('not declare');
    expect(c.cmd.closeIds).toEqual(['nos']);
    expect(c.cmd.top).toBeUndefined();
  });
  it('αν διαλέξει «Κράτα και τα δύο»: δεν κλείνει τίποτα, και το top ακολουθεί την επιλογή', async () => {
    const s = seen();
    await mount(decl(SICK), world(NOS), s);
    await press(/^Συνέχεια/);
    const second = [...document.querySelectorAll<HTMLInputElement>('.overlap-pick input')][1];
    await act(async () => { second.click(); });
    await press(/^Συνέχεια/); await press(/^Αποθήκευση/);
    const c = s.cmds[0];
    if (c.t !== 'declare') throw new Error('not declare');
    expect(c.cmd.closeIds).toBeUndefined();
    expect(c.cmd.top).toBe(true);
  });
  it('δύο άδειες (όχι ανοιχτό νοσοκομείο): η ερώτηση όπως πριν, χωρίς «Κλείσε»', async () => {
    const lv: Status = { id: 'lv', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-26', to: '2026-01-30' };
    await mount(decl(SICK), world(lv), seen());
    await press(/^Συνέχεια/);
    expect([...document.querySelectorAll('.overlap-pick__opt b')].map((x) => x.textContent)).toEqual(['Η νέα: Αναρρωτική', 'Η παλιά: ΚΑ']);
  });
});

describe('P-237: κατάσταση πάνω σε μέρες με έξοδο', () => {
  const o = (id: string, d: string): Status => ({ id, pid: 1, type: 'OUT', from: d, to: d });
  const APS = { pids: [1], type: 'APS', from: '2026-01-22', to: '2026-01-24' };
  it('η ερώτηση λέει ΚΑΘΕ μέρα με έξοδο και προσφέρει «Βγάλε τις εξόδους αυτών των ημερών» τικαρισμένο', async () => {
    await mount(decl(APS), world(o('a', '2026-01-22'), o('b', '2026-01-23')), seen());
    await press(/^Συνέχεια/);
    const t = dlg().textContent!;
    expect(t).toMatch(/έχει έξοδο: Πέμ 22\/01, Παρ 23\/01/);
    const box = [...document.querySelectorAll<HTMLInputElement>('.ui-dialog .rule input')].find((i) => /Βγάλε τις εξόδους/.test(i.parentElement!.textContent!))!;
    expect(box.checked).toBe(true);
  });
  it('Αποθήκευση με το τικ: dropOuts στην εντολή· χωρίς το τικ: όχι', async () => {
    for (const untick of [false, true]) {
      const s = seen();
      await mount(decl(APS), world(o('a', '2026-01-22')), s);
      await press(/^Συνέχεια/);
      if (untick) await act(async () => { [...document.querySelectorAll<HTMLInputElement>('.ui-dialog .rule input')].find((i) => /Βγάλε τις εξόδους/.test(i.parentElement!.textContent!))!.click(); });
      await press(/^Συνέχεια/); await press(/^Αποθήκευση/);
      const c = s.cmds[0];
      if (c.t !== 'declare') throw new Error('not declare');
      expect(c.cmd.dropOuts).toBe(untick ? undefined : true);
      act(() => root!.unmount()); host?.remove(); root = null; host = null;
    }
  });
});

describe('P-053: «Έως» με λάθος ημερομηνία', () => {
  it('μέρα πριν το «Από»: κόκκινη γραμμή, το κουμπί μένει κλειστό, η ημερομηνία δεν γίνεται σιωπηλά σημερινή', async () => {
    await mount(decl({ pids: [1], type: 'LEAVE', kind: 'Κανονική', from: '2026-12-14', to: '2026-12-16' }), world(), seen());
    const to = document.querySelector<HTMLInputElement>('#dr-to')!;
    await act(async () => { to.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(to, '18/12/2025'); to.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { to.blur(); to.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    const err = document.querySelector('.field__error')!;
    expect(err.textContent).toContain('18/12/2025');
    expect(err.textContent).toContain('πριν από το «Από»');
    expect(document.querySelector<HTMLInputElement>('#dr-to')!.value).toBe('18/12/2025');
    expect(buttons().find((b) => /^Συνέχεια/.test(b.textContent!))!.disabled).toBe(true);
  });
  it('σωστή μέρα μετά: η γραμμή φεύγει και το κουμπί ανοίγει', async () => {
    await mount(decl({ pids: [1], type: 'LEAVE', kind: 'Κανονική', from: '2026-12-14', to: '2026-12-16' }), world(), seen());
    const set = async (v: string) => { const to = document.querySelector<HTMLInputElement>('#dr-to')!; await act(async () => { to.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(to, v); to.dispatchEvent(new Event('input', { bubbles: true })); }); await act(async () => { to.blur(); to.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }); };
    await set('18/12/2025'); expect(document.querySelector('.field__error')).not.toBeNull();
    await set('20/12/2026');
    expect(document.querySelector('.field__error')).toBeNull();
    expect(buttons().find((b) => /^Συνέχεια/.test(b.textContent!))!.disabled).toBe(false);
  });
});

describe('P-137: «Παράταση…»', () => {
  const lv: Status = { id: 'lv', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-01-26', to: '2026-01-30' };
  it('το παράθυρο «Άλλαξε» μιας άδειας έχει «Παράταση…» που ανοίγει τη διόρθωση με extend', async () => {
    const s = seen();
    await mount(React.createElement(StatusFixDialog, { st: lv, onClose() {} }), world(lv), s);
    await press(/^Παράταση…/);
    expect(s.declared).toHaveLength(1);
    expect(s.declared[0]).toMatchObject({ replace: 'lv', extend: true, to: '2026-01-30' });
  });
  it('οι ποινές και τα νοσοκομεία δεν έχουν «Παράταση…»', async () => {
    await mount(React.createElement(StatusFixDialog, { st: NOS, onClose() {} }), world(NOS), seen());
    expect(buttons().some((b) => /Παράταση/.test(b.textContent!))).toBe(false);
  });
  it('ο τίτλος λέει «Παράταση», χωρίς «λάθος»· το «Έως» έχει τον κέρσορα· η αποθήκευση στέλνει replaceStatus με word', async () => {
    const s = seen();
    await mount(decl({ replace: 'lv', extend: true, pids: [1], type: 'LEAVE', kind: 'Κανονική', from: lv.from, to: lv.to }), world(lv), s);
    expect(dlg().querySelector('.ui-dialog__title, h2')!.textContent).toBe('Παράταση: ΚΑ');
    expect(dlg().textContent).not.toMatch(/λάθος/);
    expect(document.activeElement?.id).toBe('dr-to');
    await press(/^Συνέχεια/);
    expect(dlg().textContent).not.toMatch(/λάθος/);
    await press(/^Αποθήκευση/);
    const c = s.cmds[0];
    if (c.t !== 'replaceStatus') throw new Error('not replaceStatus');
    expect(c.word).toBe('Παράταση');
  });
});

describe('P-058: «ΣΧΟΛΕΙΟ» στην αναζήτηση της κατάστασης', () => {
  it('η αναζήτηση «σχολ» βρίσκει ΣΧΟΛΕΙΟ· το διάλεγμα δηλώνει απόσπαση με λόγο ΣΧΟΛΕΙΟ', async () => {
    const s = seen();
    await mount(decl({ pids: [1] }), world(), s);
    const q = document.querySelector<HTMLInputElement>('.ui-dialog input[data-autofocus]')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, 'σχολ'); q.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(dlg().textContent).not.toContain('Καμία κατάσταση');
    const pick = [...document.querySelectorAll<HTMLElement>('.ui-dialog [role=option], .ui-dialog button, .ui-dialog label')].find((x) => /ΣΧΟΛΕΙΟ/.test(x.textContent || ''))!;
    expect(pick).toBeTruthy();
    await act(async () => { pick.click(); });
    await press(/^Συνέχεια/); await press(/^Αποθήκευση/);
    const c = s.cmds[0];
    if (c.t !== 'declare') throw new Error('not declare');
    expect([c.cmd.type, c.cmd.kind]).toEqual(['APS', 'ΣΧΟΛΕΙΟ']);
  });
});

describe('P-058: στελέχη, η αναζήτηση «σχολ» βρίσκει την Απόσπαση σε άλλη μονάδα', () => {
  it('μια επιλογή με data-search βρίσκεται και με τη λέξη που δεν φαίνεται· χωρίς αυτήν δεν βρίσκεται', async () => {
    const el = React.createElement(Select, { value: 'ka', search: true, 'aria-label': 'Κατάσταση' }, React.createElement('option', { value: 'ka' }, 'Κανονική άδεια'), React.createElement('option', { value: 'allh', 'data-search': 'σχολείο' }, 'Απόσπαση σε άλλη μονάδα (Άλλη Μ.)'));
    await mount(el, world(), seen());
    await act(async () => { (document.querySelector('button[role=combobox]') as HTMLButtonElement).click(); });
    const q = document.querySelector<HTMLInputElement>('.ui-dd__q')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, 'σχολ'); q.dispatchEvent(new Event('input', { bubbles: true })); });
    expect([...document.querySelectorAll('.ui-dd__list [role=option]')].map((x) => x.textContent)).toEqual(['Απόσπαση σε άλλη μονάδα (Άλλη Μ.)']);
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, 'ναυτ'); q.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(document.querySelector('.ui-dd__none')).not.toBeNull();
  });
});

describe('P-058: το παράθυρο κατάστασης στελέχους', () => {
  it('η αναζήτηση «σχολ» στη λίστα καταστάσεων βρίσκει «Απόσπαση σε άλλη μονάδα»', async () => {
    const st = world();
    st.cadreList = [{ id: 'c1', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΙΟΣ', first: 'ΒΗΤΑΣ', active: true }];
    await mount(React.createElement(StatusDialog, { c: st.cadreList[0], onClose() {} }), st, seen());
    await act(async () => { (document.querySelector('#ca-k') as HTMLButtonElement).click(); });
    const q = document.querySelector<HTMLInputElement>('.ui-dd__q')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, 'σχολ'); q.dispatchEvent(new Event('input', { bubbles: true })); });
    expect([...document.querySelectorAll('.ui-dd__list [role=option]')].map((x) => x.textContent)).toEqual([
      expect.stringContaining('Απόσπαση σε άλλη μονάδα'),
      // ΦΕΚ step 6: the ready leave of the στελέχη has the letters in its own name
      expect.stringContaining('Σχολική παρακολούθηση'),
    ]);
  });
});
