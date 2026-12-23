// @vitest-environment jsdom
// «Ρυθμίσεις › Λειτουργίες» and «Δήλωσε κατάσταση» with only the cadre open: one press is one command with the right
// `settings.hide`, and the question of «Στρατιώτες» closes what is ticked.
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { benchState } from '../bench/state';
import type { Command } from '../src/core/commands/types';
import { ScreensCard } from '../src/renderer/pages/settings/ui/screens/ScreensCard';
import { CadreDeclare } from '../src/renderer/features/cadre-edit';
import { setupHide, setupOf } from '../src/renderer/shared/lib/functions';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { StoreCtx } from '../src/renderer/store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

const base = benchState({ n: 4, days: 5, fut: 1, end: '2026-11-09' });
function show(el: ReactNode, hide: string[] = []) {
  const run = vi.fn(async (_c: Command, _label?: string) => null);
  const state = { ...base, settings: { ...base.settings, hide } };
  const store = { state, run, today: '2026-11-09', tomorrow: '2026-11-10', audit: [], boot: {} };
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(createElement(StoreCtx.Provider, { value: store as never }, el)));
  return run;
}
const all = <T extends Element>(sel: string) => [...document.querySelectorAll<T & HTMLElement>(sel)];
const press = (el: Element | undefined) => act(() => (el as HTMLElement).click());
const fnSwitch = (name: string) => document.querySelector(`[aria-label="Η οθόνη ${name}"]`)!;
const button = (text: string) => all<HTMLButtonElement>('button').find((b) => b.textContent === text);
const hideOf = (run: ReturnType<typeof show>) =>
  (run.mock.calls[0]![0] as { settings: { hide: string[] } }).settings.hide;

describe('«Λειτουργίες»', () => {
  it('a switch is one command', () => {
    const run = show(createElement(ScreensCard));
    press(fnSwitch('Οπλισμός'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(hideOf(run)).toEqual([HIDE_V2, 'weapons']);
    expect(run.mock.calls[0]![1]).toBe('κλείσιμο οθόνης «Οπλισμός»');
  });
  it('a set-up is one command with no question; the one in force does nothing', () => {
    const run = show(createElement(ScreensCard));
    press(button('Όλα'));
    expect(run).not.toHaveBeenCalled();
    press(button('Στελέχη'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(hideOf(run)).toEqual(setupHide('cadre'));
    expect(setupOf({ hide: hideOf(run) })).toBe('cadre');
  });
  it('closing «Στρατιώτες» asks first; «Άκυρο» saves nothing', () => {
    const run = show(createElement(ScreensCard));
    press(fnSwitch('Στρατιώτες'));
    expect(document.body.textContent).toContain('Κλείσε τους Στρατιώτες;');
    expect(run).not.toHaveBeenCalled();
    press(button('Άκυρο'));
    expect(run).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('Κλείσε τους Στρατιώτες;');
  });
  it('the answer closes «Στρατιώτες» and the ticked ones in one command', () => {
    const run = show(createElement(ScreensCard));
    press(fnSwitch('Στρατιώτες'));
    press(button('Κλείσε 4 λειτουργίες'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(hideOf(run)).toEqual([HIDE_V2, 'people', 'guard', 'outs', 'records.req']);
  });
  it('with nothing ticked only «Στρατιώτες» closes', () => {
    const run = show(createElement(ScreensCard));
    press(fnSwitch('Στρατιώτες'));
    for (const box of all<HTMLInputElement>('.scr-ask__group input:checked')) press(box);
    press(button('Κλείσε τους Στρατιώτες'));
    expect(hideOf(run)).toEqual([HIDE_V2, 'people']);
  });
  it('no question when «Στελέχη» is closed already', () => {
    const run = show(createElement(ScreensCard), [HIDE_V2, 'cadre']);
    press(fnSwitch('Στρατιώτες'));
    expect(hideOf(run)).toEqual([HIDE_V2, 'cadre', 'people']);
  });
});

describe('«Δήλωσε κατάσταση» of the στελέχη', () => {
  it('lists the active στελέχη; a press opens their status window', () => {
    show(createElement(CadreDeclare, { onClose: () => {} }), setupHide('cadre'));
    const active = base.cadreList.filter((c) => c.active);
    const rows = all<HTMLButtonElement>('.cdeclare__opt');
    expect(rows).toHaveLength(active.length);
    press(rows[0]);
    expect(document.querySelector('.cdeclare')).toBeNull();
    expect(document.body.textContent).toContain('Κατάσταση');
  });
});
