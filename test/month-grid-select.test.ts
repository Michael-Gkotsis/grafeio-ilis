// @vitest-environment jsdom
// Πρόγραμμα αδειών στελεχών › «Άλλη κατάσταση…» (Michael, 4/12): το μενού του πλέγματος έχει λίστα επιλογής (Select), και η ανοιχτή λίστα
// μπαίνει στο τέλος της σελίδας, έξω από το μενού. Το κλικ σε μια επιλογή της έκλεινε το μενού και η κατάσταση (π.χ. «Πρατήριο») δεν γραφόταν.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MonthGrid } from '../src/renderer/monthGrid';
import { Select } from '../src/renderer/select';
import { html } from '../src/renderer/ui';
import { planDays } from '../src/shared/cadrePlan';
import { DEFAULT_SETTINGS } from '../src/shared/domain';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
  (globalThis as any).window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; document.body.innerHTML = ''; });

const days = planDays(DEFAULT_SETTINGS, '2026-12');
// το μενού όπως στο PlanMenu: λίστα «Άλλη κατάσταση» και κουμπί «Βάλε»
function Menu({ go }: { go: (kind: string) => void }) {
  const [kind, setKind] = useState('');
  return html`<div className="mg-menu__other"><${Select} id="mg-k" value=${kind} onChange=${(e: any) => setKind(e.target.value)}><option value="">Διάλεξε…</option><option value="Πρατήριο">Πρατήριο</option><option value="Φυλάκιο">Φυλάκιο</option><//>
    <button type="button" id="put" disabled=${!kind} onClick=${() => go(kind)}>Βάλε</button></div>`;
}
async function mount(go: (kind: string) => void) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const rows = [{ id: 'c1', head: 'Στέλεχος', cells: days.map(() => ({})) }];
  await act(async () => { root!.render(React.createElement(() => html`<${MonthGrid} days=${days} rows=${rows} headLabel="Στελέχη" menu=${() => html`<${Menu} go=${go}/>`}/>`)); });
}
const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
const openMenu = async () => { const td = document.querySelector('tr[data-row="c1"] td[data-i="3"]')!; await fire(td, 'mousedown'); await fire(td, 'mouseup'); };

describe('MonthGrid: λίστα επιλογής μέσα στο μενού', () => {
  it('το κλικ σε επιλογή της λίστας δεν κλείνει το μενού και το «Βάλε» δίνει την επιλογή', async () => {
    const got: string[] = []; await mount(k => got.push(k));
    await openMenu();
    expect(document.querySelector('.mg-menu')).not.toBeNull();
    await act(async () => { (document.getElementById('mg-k') as HTMLElement).click(); });
    const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(x => x.textContent === 'Πρατήριο')!;
    expect(opt).toBeTruthy();
    await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); });
    expect(document.querySelector('.mg-menu')).not.toBeNull();   // πριν: το μενού είχε κλείσει
    await act(async () => { (document.getElementById('put') as HTMLElement).click(); });
    expect(got).toEqual(['Πρατήριο']);
  });
  it('Esc με ανοιχτή λίστα κλείνει μόνο τη λίστα· Esc χωρίς λίστα κλείνει το μενού· κλικ έξω κλείνει το μενού', async () => {
    await mount(() => {});
    await openMenu();
    await act(async () => { (document.getElementById('mg-k') as HTMLElement).click(); });
    expect(document.querySelector('.ui-dd__pop')).not.toBeNull();
    await act(async () => { (document.getElementById('mg-k') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    expect(document.querySelector('.ui-dd__pop')).toBeNull(); expect(document.querySelector('.mg-menu')).not.toBeNull();
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    expect(document.querySelector('.mg-menu')).toBeNull();
    await openMenu(); expect(document.querySelector('.mg-menu')).not.toBeNull();
    await fire(document.body, 'mousedown');
    expect(document.querySelector('.mg-menu')).toBeNull();
  });
});
