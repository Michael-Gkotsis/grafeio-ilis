// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// UX v2 step 2 (plan 4/12, section 11): the «Περισσότερα ▾» menu of a screen («MoreMenu»): closed until pressed, rows in sections,
// a switch row, a grey row with its reason, Escape and the arrow keys. Only made-up rows.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MoreMenu, type MoreSection } from '../src/renderer/shared/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
async function mount(sections: MoreSection[]) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(MoreMenu, { sections })); });
  return host;
}
const button = (h: HTMLElement) => h.querySelector<HTMLButtonElement>('.more__btn')!;
const items = (h: HTMLElement) => [...h.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')];
const open = async (h: HTMLElement) => { await act(async () => { button(h).click(); }); };

describe('το μενού «Περισσότερα»', () => {
  it('είναι κλειστό ώσπου να πατηθεί το κουμπί· μετά δείχνει τις γραμμές κάτω από τίτλους', async () => {
    const hits: string[] = [];
    const h = await mount([
      { key: 'a', title: 'Συμπλήρωση', rows: [{ key: 'x', label: 'Πρώτη…', onClick: () => hits.push('x'), value: 'Τώρα' }] },
      { key: 'b', title: 'Ρύθμιση', rows: [{ key: 'y', label: 'Δεύτερη…', onClick: () => hits.push('y') }] },
    ]);
    expect(h.querySelector('.more__menu')).toBeNull(); expect(button(h).getAttribute('aria-expanded')).toBe('false');
    await open(h);
    expect(button(h).getAttribute('aria-expanded')).toBe('true');
    expect([...h.querySelectorAll('.more__title')].map(t => t.textContent)).toEqual(['Συμπλήρωση', 'Ρύθμιση']);
    expect(items(h).map(i => i.textContent)).toEqual(['Πρώτη…Τώρα ›', 'Δεύτερη…']);
    await act(async () => { items(h)[1].click(); });
    expect(hits).toEqual(['y']); expect(h.querySelector('.more__menu')).toBeNull();   // a pick closes the menu
  });
  it('μια γραμμή-διακόπτης λέει αν είναι ανοιχτή, μια γκρίζα δεν πατιέται και λέει γιατί, μια κενή ενότητα δεν φαίνεται', async () => {
    const hits: string[] = [];
    const h = await mount([
      { key: 'a', rows: [
        { key: 'sw', label: 'Αυστηρά', checked: true, onClick: () => hits.push('sw') },
        { key: 'off', label: 'Άδειασε', danger: true, disabled: true, why: 'Η μέρα είναι κλειδωμένη', onClick: () => hits.push('off') },
      ] },
      { key: 'empty', title: 'Τίποτα', rows: [] },
    ]);
    await open(h);
    const [sw, off] = items(h);
    expect(sw.getAttribute('role')).toBe('menuitemcheckbox'); expect(sw.getAttribute('aria-checked')).toBe('true'); expect(sw.querySelector('.more__switch')!.className).toContain('is-on');
    expect(off.disabled).toBe(true); expect(off.className).toContain('more__item--danger'); expect(off.getAttribute('data-tip')).toBe('Η μέρα είναι κλειδωμένη');
    expect(h.querySelector('.more__title')).toBeNull();
    await act(async () => { off.click(); });
    expect(hits).toEqual([]);
  });
  it('το Escape το κλείνει και δίνει την εστίαση στο κουμπί· τα βέλη πάνε μόνο σε γραμμές που πατιούνται', async () => {
    const h = await mount([{ key: 'a', rows: [
      { key: '1', label: 'Α', onClick() {} }, { key: '2', label: 'Β', disabled: true, onClick() {} }, { key: '3', label: 'Γ', onClick() {} },
    ] }]);
    await open(h);
    const [a, , c] = items(h);
    a.focus();
    await act(async () => { a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); });
    expect(document.activeElement).toBe(c);
    await act(async () => { c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); });
    expect(document.activeElement).toBe(a);
    await act(async () => { a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(h.querySelector('.more__menu')).toBeNull(); expect(document.activeElement).toBe(button(h));
  });
  it('ένα κλικ έξω από το μενού το κλείνει', async () => {
    const h = await mount([{ key: 'a', rows: [{ key: '1', label: 'Α', onClick() {} }] }]);
    await open(h);
    await act(async () => { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    expect(h.querySelector('.more__menu')).toBeNull();
  });
});
