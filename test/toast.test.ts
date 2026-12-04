// @vitest-environment jsdom
// Μηνύματα (toast): χρόνος κλεισίματος, όριο 3 μαζί, εμφάνιση τίτλου/λίστας/κουμπιών.
// Το περιβάλλον δεν έχει DOM: το ToastItem ζωγραφίζεται με react-dom/server και ο χρόνος ελέγχεται από τις καθαρές συναρτήσεις.
import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { ToastProvider, useToast, toastAdd, toastMs, TOAST_MAX, warnN, type ToastIn } from '../src/renderer/ui';

describe('χρόνος κλεισίματος', () => {
  it('πράσινο κλείνει μόνο του: 6 δευτερόλεπτα, 10 με κουμπιά', () => {
    expect(toastMs({ text: 'ok' })).toBe(6000);
    expect(toastMs({ tone: 'ok', text: 'ok', actions: [{ label: 'Αναίρεση', fn: () => {} }] })).toBe(10000);
  });
  it('warn και bad δεν κλείνουν μόνα τους', () => {
    expect(toastMs({ tone: 'warn', title: 'Χ' })).toBe(0);
    expect(toastMs({ tone: 'bad', title: 'Χ', actions: [{ label: 'Ξανά', fn: () => {} }] })).toBe(0);
  });
});

describe('όριο 3 μηνυμάτων', () => {
  const t = (id: string, tone?: ToastIn['tone']) => ({ id, tone, text: id });
  const ids = (l: ToastIn[]) => l.map((x: any) => x.id);
  it('το 4ο διώχνει το παλαιότερο πράσινο', () => {
    let l: any[] = [];
    for (const x of [t('a', 'bad'), t('b'), t('c', 'warn')]) l = toastAdd(l, x);
    expect(ids(toastAdd(l, t('d')))).toEqual(['a', 'c', 'd']);
  });
  it('χωρίς πράσινο φεύγει το παλαιότερο', () => {
    let l: any[] = [];
    for (const x of [t('a', 'bad'), t('b', 'warn'), t('c', 'bad')]) l = toastAdd(l, x);
    expect(ids(toastAdd(l, t('d', 'warn')))).toEqual(['b', 'c', 'd']);
    expect(l.length).toBe(TOAST_MAX);
  });
  it('το νέο πράσινο δεν διώχνει τον εαυτό του όταν τα άλλα δεν είναι πράσινα', () => {
    let l: any[] = [];
    for (const x of [t('a', 'bad'), t('b', 'warn'), t('c', 'bad')]) l = toastAdd(l, x);
    expect(ids(toastAdd(l, t('d')))).toEqual(['b', 'c', 'd']);
  });
});

describe('εμφάνιση', () => {
  // δείχνει ένα μήνυμα με αρχικό push μέσω του Provider δεν γίνεται χωρίς DOM· ζωγραφίζουμε το ToastProvider κενό και ελέγχουμε το δοχείο
  it('το δοχείο έχει aria-live', () => {
    expect(renderToString(React.createElement(ToastProvider, null, 'x'))).toContain('aria-live="polite"');
  });
  it('η προειδοποίηση έχει ενικό και πληθυντικό', () => {
    expect(warnN(1)).toBe('1 προειδοποίηση');
    expect(warnN(3)).toBe('3 προειδοποιήσεις');
  });
  it('τίτλος, λίστα, κουμπιά και ✕ ζωγραφίζονται', async () => {
    const mod: any = await import('../src/renderer/ui');
    const Item = mod.ToastItem;
    const out = renderToString(React.createElement(Item, { t: { id: 'q', tone: 'warn', title: 'Βγήκε Χ, με 2 προειδοποιήσεις', text: 'α.xlsx', items: ['πρώτη', 'δεύτερη'], actions: [{ label: 'Φάκελος', fn: () => {} }] }, remove: () => {} }));
    expect(out).toContain('ui-toast--warn');
    expect(out).toContain('role="status"');
    expect(out).toContain('Βγήκε Χ, με 2 προειδοποιήσεις');
    expect((out.match(/<li>/g) || []).length).toBe(2);
    expect(out).toContain('Φάκελος');
    expect(out).toContain('aria-label="Κλείσιμο"');
    expect(out).not.toContain('ui-toast__tmr');   // warn: χωρίς χρονόμετρο
    const bad = renderToString(React.createElement(Item, { t: { id: 'w', tone: 'bad', title: 'Δεν έγινε.', text: 'λόγος' }, remove: () => {} }));
    expect(bad).toContain('role="alert"');
    const ok = renderToString(React.createElement(Item, { t: { id: 'o', text: 'Έγινε' }, remove: () => {} }));
    expect(ok).toContain('ui-toast--ok');
    expect(ok).toContain('ui-toast__tmr');
  });
});

// Σε πραγματικό DOM (jsdom) με ψεύτικο χρόνο: κλείνει το πράσινο, μένουν τα άλλα, παύση με ποντίκι, όριο 3
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
describe('στον ζωντανό Provider', () => {
  let root: Root | null = null; let host: HTMLElement | null = null; let push: (t: ToastIn) => void = () => {};
  const Grab = () => { push = useToast(); return null; };
  const mount = () => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); act(() => root!.render(React.createElement(ToastProvider, null, React.createElement(Grab)))); };
  const count = () => document.querySelectorAll('.ui-toast').length;
  afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; vi.useRealTimers(); });

  it('πράσινο κλείνει στα 6 δευτερόλεπτα, warn και bad μένουν ως το ✕', () => {
    vi.useFakeTimers(); mount();
    act(() => { push({ text: 'Έγινε' }); push({ tone: 'warn', title: 'Προσοχή', items: ['α', 'β'] }); push({ tone: 'bad', title: 'Δεν έγινε.', text: 'λόγος' }); });
    expect(count()).toBe(3);
    expect(document.querySelectorAll('.ui-toast__wl li').length).toBe(2);
    act(() => { vi.advanceTimersByTime(5900); }); expect(count()).toBe(3);
    act(() => { vi.advanceTimersByTime(200); }); expect(count()).toBe(2);
    act(() => { vi.advanceTimersByTime(600000); }); expect(count()).toBe(2);
    act(() => { (document.querySelector('.ui-toast--bad .ui-toast__x') as HTMLElement).click(); }); expect(count()).toBe(1);
  });
  it('με κουμπιά κλείνει στα 10 δευτερόλεπτα· με ποντίκι από πάνω σταματά', () => {
    vi.useFakeTimers(); mount();
    act(() => { push({ text: 'Έγινε', actions: [{ label: 'Αναίρεση', fn: () => {} }] }); });
    act(() => { vi.advanceTimersByTime(6000); }); expect(count()).toBe(1);
    const el = document.querySelector('.ui-toast') as HTMLElement;
    act(() => { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });   // React ακούει το mouseenter μέσω mouseover
    act(() => { vi.advanceTimersByTime(60000); }); expect(count()).toBe(1);
    act(() => { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })); });
    act(() => { vi.advanceTimersByTime(3900); }); expect(count()).toBe(1);
    act(() => { vi.advanceTimersByTime(200); }); expect(count()).toBe(0);
  });
  it('το 4ο μήνυμα διώχνει το παλαιότερο πράσινο', () => {
    vi.useFakeTimers(); mount();
    act(() => { push({ tone: 'bad', title: 'Α' }); push({ text: 'Β' }); push({ tone: 'warn', title: 'Γ' }); push({ tone: 'warn', title: 'Δ' }); });
    const t = [...document.querySelectorAll('.ui-toast')].map(e => e.textContent);
    expect(t.length).toBe(3);
    expect(t.some(x => x!.includes('Β'))).toBe(false);
  });
});
