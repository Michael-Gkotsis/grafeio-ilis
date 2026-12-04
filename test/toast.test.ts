// @vitest-environment jsdom
// Toasts (main #551): close time, the limit of 3, and what a toast draws (title, ⚠ list, buttons, ✕, timer).
// The close times run on fake timers in a live `ToastProvider`; the markup of one toast is drawn with react-dom/server.
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  TOAST_MAX,
  ToastItem,
  ToastProvider,
  toastAdd,
  toastMs,
  useToast,
  warnN,
  type ToastIn,
} from '../src/renderer/shared/ui';

describe('close time', () => {
  it('an ok toast closes by itself: 6 seconds, 10 with buttons', () => {
    expect(toastMs({ text: 'ok' })).toBe(6000);
    expect(toastMs({ tone: 'ok', text: 'ok', actions: [{ label: 'Αναίρεση', fn: () => {} }] })).toBe(10000);
  });
  it('warn and bad do not close by themselves', () => {
    expect(toastMs({ tone: 'warn', title: 'Χ' })).toBe(0);
    expect(toastMs({ tone: 'bad', title: 'Χ', actions: [{ label: 'Ξανά', fn: () => {} }] })).toBe(0);
  });
});

describe('limit of 3 toasts', () => {
  const t = (id: string, tone?: ToastIn['tone']) => ({ id, tone, text: id });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);
  const fill = (...items: ReturnType<typeof t>[]) =>
    items.reduce<ReturnType<typeof t>[]>((list, x) => toastAdd(list, x), []);
  it('the 4th drops the oldest ok toast', () => {
    expect(ids(toastAdd(fill(t('a', 'bad'), t('b'), t('c', 'warn')), t('d')))).toEqual(['a', 'c', 'd']);
  });
  it('with no ok toast the oldest leaves', () => {
    const list = fill(t('a', 'bad'), t('b', 'warn'), t('c', 'bad'));
    expect(list.length).toBe(TOAST_MAX);
    expect(ids(toastAdd(list, t('d', 'warn')))).toEqual(['b', 'c', 'd']);
  });
  it('a new ok toast does not drop itself when the others are not ok', () => {
    expect(ids(toastAdd(fill(t('a', 'bad'), t('b', 'warn'), t('c', 'bad')), t('d')))).toEqual(['b', 'c', 'd']);
  });
});

describe('markup', () => {
  it('the stack has aria-live', () => {
    expect(renderToString(React.createElement(ToastProvider, null, 'x'))).toContain('aria-live="polite"');
  });
  it('«προειδοποίηση» has a singular and a plural', () => {
    expect(warnN(1)).toBe('1 προειδοποίηση');
    expect(warnN(3)).toBe('3 προειδοποιήσεις');
  });
  it('title, list, buttons and ✕ are drawn; a warn toast has no timer', () => {
    const item = (t: ToastIn) =>
      renderToString(React.createElement(ToastItem, { t: { id: 'q', ...t }, remove: () => {} }));
    const warn = item({
      tone: 'warn',
      title: 'Βγήκε Χ, με 2 προειδοποιήσεις',
      text: 'α.xlsx',
      items: ['πρώτη', 'δεύτερη'],
      actions: [{ label: 'Φάκελος', fn: () => {} }],
    });
    expect(warn).toContain('ui-toast--warn');
    expect(warn).toContain('role="status"');
    expect(warn).toContain('Βγήκε Χ, με 2 προειδοποιήσεις');
    expect((warn.match(/<li>/g) || []).length).toBe(2);
    expect(warn).toContain('Φάκελος');
    expect(warn).toContain('aria-label="Κλείσιμο"');
    expect(warn).not.toContain('ui-toast__tmr');
    expect(item({ tone: 'bad', title: 'Δεν έγινε.', text: 'λόγος' })).toContain('role="alert"');
    const ok = item({ text: 'Έγινε' });
    expect(ok).toContain('ui-toast--ok');
    expect(ok).toContain('ui-toast__tmr');
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
describe('in a live provider', () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;
  let push: (t: ToastIn) => void = () => {};
  const Grab = () => {
    push = useToast();
    return null;
  };
  const mount = () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(React.createElement(ToastProvider, null, React.createElement(Grab))));
  };
  const count = () => document.querySelectorAll('.ui-toast').length;
  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
    root = null;
    host = null;
    vi.useRealTimers();
  });

  it('ok closes at 6 seconds, warn and bad stay until ✕', () => {
    vi.useFakeTimers();
    mount();
    act(() => {
      push({ text: 'Έγινε' });
      push({ tone: 'warn', title: 'Προσοχή', items: ['α', 'β'] });
      push({ tone: 'bad', title: 'Δεν έγινε.', text: 'λόγος' });
    });
    expect(count()).toBe(3);
    expect(document.querySelectorAll('.ui-toast__wl li').length).toBe(2);
    act(() => {
      vi.advanceTimersByTime(5900);
    });
    expect(count()).toBe(3);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(count()).toBe(2);
    act(() => {
      vi.advanceTimersByTime(600000);
    });
    expect(count()).toBe(2);
    act(() => {
      (document.querySelector('.ui-toast--bad .ui-toast__x') as HTMLElement).click();
    });
    expect(count()).toBe(1);
  });
  it('with buttons it closes at 10 seconds; the mouse over it stops the timer', () => {
    vi.useFakeTimers();
    mount();
    act(() => {
      push({ text: 'Έγινε', actions: [{ label: 'Αναίρεση', fn: () => {} }] });
    });
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(count()).toBe(1);
    const el = document.querySelector('.ui-toast') as HTMLElement;
    // why: React listens to mouseenter through mouseover
    act(() => {
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(count()).toBe(1);
    act(() => {
      el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
    });
    act(() => {
      vi.advanceTimersByTime(3900);
    });
    expect(count()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(count()).toBe(0);
  });
  it('the 4th toast drops the oldest ok one', () => {
    vi.useFakeTimers();
    mount();
    act(() => {
      push({ tone: 'bad', title: 'Α' });
      push({ text: 'Β' });
      push({ tone: 'warn', title: 'Γ' });
      push({ tone: 'warn', title: 'Δ' });
    });
    const texts = [...document.querySelectorAll('.ui-toast')].map((e) => e.textContent ?? '');
    expect(texts.length).toBe(3);
    expect(texts.some((x) => x.includes('Β'))).toBe(false);
  });
});
