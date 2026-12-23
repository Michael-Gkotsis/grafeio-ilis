// @vitest-environment jsdom
// The screens of the numbers of the law: the list «Θητεία», the card «Παραμεθόριος και θητεία» (months of a new man, days of
// φυλάκιση) and the window of the men with 8 months. Only made-up names.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/core/commands';
import type { AppState } from '../src/core/model/state';
import { serveLabel, SERVE_CHOICES } from '../src/core/model/serve';
import {
  eightMonths,
  eightNote,
  jailCmd,
  jailText,
  newServeCmd,
} from '../src/renderer/pages/settings/model/borderView';
import { BorderCard } from '../src/renderer/pages/settings/ui/sections/BorderCard';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { fakeState } from './fixtures';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const CTX = { today: '2026-12-23', newId: () => 'x' };
const withEight = (): AppState => {
  const s = fakeState(6);
  return { ...s, people: s.people.map((p, i) => (i < 2 ? { ...p, serve: 8 as const } : p)) };
};

describe('pure', () => {
  it('each command holds only what differs', () => {
    const border = { from: '2026-01-01' };
    expect(newServeCmd({ border }, 8)).toMatchObject({ t: 'setSettings', settings: { newServe: 8 } });
    expect(newServeCmd({ border }, 9)).toMatchObject({ settings: { newServe: undefined } });
    expect(newServeCmd({}, 12)).toMatchObject({ settings: { newServe: undefined } });
    expect(jailText({})).toBe('20');
    expect(jailCmd({}, '20')).toBeNull();
    expect(jailCmd({}, '-3')).toBeNull();
    expect(jailCmd({}, '10')).toMatchObject({ settings: { jailFree: 10 } });
    expect(jailCmd({}, '')).toMatchObject({ settings: { jailFree: null } });
    expect(jailCmd({ jailFree: 10 }, '20')).toMatchObject({ settings: { jailFree: undefined } });
  });
  it('the men with 8 months and the line about them', () => {
    expect(eightMonths(withEight().people)).toHaveLength(2);
    expect([eightNote(0), eightNote(1).slice(0, 21), eightNote(2).slice(0, 20)]).toEqual([
      '',
      'Ένας στρατιώτης έχει ',
      '2 στρατιώτες έχουν θ',
    ]);
  });
});

describe('the card', () => {
  let root: Root | null = null;
  let host: HTMLElement;
  let cur: AppState;
  let cmds: Command[];
  beforeAll(() => {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    host.remove();
  });
  const paint = () =>
    act(async () => {
      const run = async (c: Command) => {
        cmds.push(c);
        cur = apply(cur, c, CTX).state;
        await paint();
        return cur;
      };
      const store = { state: cur, today: CTX.today, tomorrow: '2026-12-24', run } as unknown as StoreValue;
      const scope = { office: null, all: null } as unknown as ScopeValue;
      const card = React.createElement(BorderCard);
      root?.render(
        React.createElement(
          ScopeCtx.Provider,
          { value: scope },
          React.createElement(StoreCtx.Provider, { value: store }, card),
        ),
      );
    });
  const open = async (s: AppState) => {
    cur = s;
    cmds = [];
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await paint();
  };
  const press = (sel: string, re: RegExp) =>
    act(async () => {
      [...document.querySelectorAll<HTMLElement>(sel)].find((b) => re.test(b.textContent || ''))?.click();
    });

  it('the list has every choice with who serves it; one press = one command', async () => {
    await open(fakeState(3));
    await press('#bd-serve', /12 μήνες/);
    const opts = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].map((o) => o.textContent);
    expect(opts).toEqual(SERVE_CHOICES.map(serveLabel));
    await press('.ui-dd__pop [role="option"]', /^9 μήνες/);
    expect(cmds).toHaveLength(1);
    expect(cur.settings.newServe).toBe(9);
    expect(document.body.textContent).not.toContain('Δες τους…');
  });
  it('men with 8 months: all ticked, the reduced one stays out, ONE command', async () => {
    await open(withEight());
    await press('button', /^Δες τους/);
    const ticks = [...document.querySelectorAll<HTMLInputElement>('.essostay__row input')];
    expect(ticks.map((t) => t.checked)).toEqual([true, true]);
    await act(async () => ticks[0].click());
    await press('button', /^Βάλε 9 μήνες σε 1/);
    expect(cmds).toHaveLength(1);
    expect(cur.people.filter((p) => p.serve === 9)).toHaveLength(1);
    expect(eightMonths(cur.people)).toHaveLength(1);
    expect(document.querySelector('.essostay__list')).toBeNull();
  });
});
