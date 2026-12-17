// @vitest-environment jsdom
// «Αναλύσεις» L25.12a: «Δείκτες» (cards, period, star, limit) and the page of one measure on the screen, with the
// engine behind a fake `analysisRun`. Also: the questions are asked one at a time, a read-only scope has no star, and
// «Νέα ερώτηση…» reaches the start page.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Result } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { FIRST_PIC_MS } from '../src/renderer/pages/analyses/model/queue';
import { fakeState } from './fixtures';
import { cadreWorld } from './support/measure-who-world';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const state: AppState = fakeState(16);

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

interface Wire {
  asked: { scope: string; q: Query }[];
  runs: Command[];
  maxLive: number;
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
const settle = async () => {
  // the queue waits FIRST_PIC_MS once, then asks one question after another (each 1 ms in this fake)
  await act(async () => new Promise((r) => setTimeout(r, FIRST_PIC_MS + 20)));
  for (let i = 0; i < 30; i++) await act(async () => new Promise((r) => setTimeout(r, 15)));
  await flush();
};
async function show(
  opts: { scope?: Partial<ScopeValue>; start?: Record<string, unknown>; state?: AppState } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [], maxLive: 0 };
  let live = 0;
  const st = opts.state ?? state;
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      live += 1;
      wire.maxLive = Math.max(wire.maxLive, live);
      await new Promise((r) => setTimeout(r, 1));
      live -= 1;
      return runQuery(st, q) as Result;
    },
  };
  const store = {
    state: st,
    today: TODAY,
    tomorrow: '2026-10-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.runs.push(c);
      return st;
    },
    undoMark: () => ({ label: '', fn() {} }),
  };
  const scope: ScopeValue = {
    office: null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
    ...opts.scope,
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(
          StoreCtx.Provider,
          { value: store as never },
          React.createElement(
            StatefulNav,
            { start: opts.start },
            React.createElement(ToastProvider, null, React.createElement(AnalysesScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  return wire;
}
const text = () => host?.textContent ?? '';
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));
const cards = () => [...(host?.querySelectorAll('.an__mcard') ?? [])];

describe('«Δείκτες»', () => {
  it('opens on the six default cards with «…» first; the numbers come one question at a time', async () => {
    const wire = await show();
    expect(text()).toContain('Δείκτες');
    expect(cards().map((c) => c.querySelector('.an__mcard-name')?.textContent)).toEqual([
      'Διαθέσιμοι (με στελέχη)',
      'Απόντες (με στελέχη)',
      'Υπηρεσίες',
      'Κενές θέσεις',
      'Μέρες άδειας',
      'Όπλα που βγήκαν και δεν γύρισαν',
    ]);
    expect(cards()[0].textContent).toContain('…');
    expect(wire.asked).toHaveLength(0);
    await settle();
    expect(wire.asked.length).toBeGreaterThan(6);
    expect(wire.maxLive).toBe(1);
    expect(cards().some((c) => c.textContent?.includes('…'))).toBe(false);
    // «Όλοι οι δείκτες» is the left column, the kept analyses are at its end
    expect(host?.querySelector('[aria-label="Όλοι οι δείκτες"]')?.textContent).toContain('ΔΥΝΑΜΗ');
    expect(host?.querySelector('[aria-label="Όλοι οι δείκτες"]')?.textContent).toContain('Οι αναλύσεις μου');
  });
  it('a period chip asks the new days and the old queue is dropped', async () => {
    const wire = await show();
    await press(byText('button', '7 μέρες'));
    await settle();
    const days = new Set(wire.asked.map((a) => a.q.range.from));
    expect(days.has('2026-10-09')).toBe(true);
    expect(wire.asked.filter((a) => a.q.range.from === '2026-10-01')).toHaveLength(0);
  });
  it('the star follows a measure with ONE setFollow that holds the default set and the new one; none in a read-only scope', async () => {
    const wire = await show();
    await press(byText('button[aria-expanded]', 'ΔΥΝΑΜΗ'));
    await press(host?.querySelector('[aria-label="Παρακολούθησε: Κωλυόμενοι (με στελέχη)"]'));
    expect(wire.runs).toHaveLength(1);
    const cmd = wire.runs[0] as Extract<Command, { t: 'setFollow' }>;
    expect(cmd.t).toBe('setFollow');
    expect(cmd.tiles.map((t) => t.measure)).toHaveLength(7);
    expect(cmd.tiles[6].measure).toBe('cat:kol');
    expect(cmd.note).toBe('Παρακολούθηση: Κωλυόμενοι (με στελέχη)');
  });
  it('the groups of «Όλοι οι δείκτες» start closed, still show a followed measure, and fold open and shut', async () => {
    await show();
    const heads = () => [...(host?.querySelectorAll('.an__mgroup-title') ?? [])];
    expect(heads().length).toBeGreaterThan(1);
    expect(heads().every((h) => h.getAttribute('aria-expanded') === 'false')).toBe(true);
    const list = host?.querySelector('[aria-label="Όλοι οι δείκτες"]');
    // «Διαθέσιμοι» is followed by default, «Κωλυόμενοι» is not
    expect(list?.querySelector('[aria-label="Μην παρακολουθείς: Διαθέσιμοι (με στελέχη)"]')).not.toBeNull();
    expect(list?.querySelector('[aria-label="Παρακολούθησε: Κωλυόμενοι (με στελέχη)"]')).toBeNull();
    const head = byText('.an__mgroup-title', 'ΔΥΝΑΜΗ');
    await press(head);
    expect(head?.getAttribute('aria-expanded')).toBe('true');
    expect(list?.querySelector('[aria-label="Παρακολούθησε: Κωλυόμενοι (με στελέχη)"]')).not.toBeNull();
    await press(head);
    expect(head?.getAttribute('aria-expanded')).toBe('false');
    expect(list?.querySelector('[aria-label="Παρακολούθησε: Κωλυόμενοι (με στελέχη)"]')).toBeNull();
  });
  it('another office shows the list with no star button', async () => {
    await show({ scope: { office: { id: 'a', level: 'company', name: '2ος Λόχος' } } });
    expect(host?.querySelector('.an__star')).toBeNull();
    expect(cards()).toHaveLength(6);
  });
  it('«Νέα ερώτηση…» reaches the start page and «‹ Δείκτες» comes back', async () => {
    await show();
    await press(byText('button', 'Νέα ερώτηση…'));
    expect(text()).toContain('Τι θέλεις να μάθεις;');
    expect(text()).toContain('Έτοιμες αναλύσεις');
    expect(cards()).toHaveLength(0);
    await press(byText('button', '‹ Δείκτες'));
    expect(cards()).toHaveLength(6);
  });
  it('«+ Πρόσθεσε δείκτη» puts the cursor in the search of the left list', async () => {
    await show();
    await press(byText('button', '+ Πρόσθεσε δείκτη'));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Βρες δείκτη');
  });
});

describe('the page of one measure', () => {
  it('a card press opens it: the name, the meaning, the bar and the star; «‹ Δείκτες» returns', async () => {
    const wire = await show();
    await press(cards()[1]);
    expect(host?.querySelector('h1')?.textContent).toContain('Απόντες');
    expect(text()).toContain('το παρακολουθείς');
    expect(host?.querySelector('[aria-label="Περίοδος"]')).not.toBeNull();
    expect(host?.querySelector('[aria-label="Σύγκρινε με"]')).not.toBeNull();
    expect(byText('button', 'Εκτύπωση')).toBeUndefined();
    await settle();
    expect(wire.maxLive).toBe(1);
    expect(host?.querySelector('.an__big-num')?.textContent).not.toBe('…');
    await press(byText('button', '‹ Δείκτες'));
    expect(cards()).toHaveLength(6);
  });
  it('the limit is grey with the tip while the measure is not followed; «Άτομα» shows only for a share', async () => {
    await show({ start: { anaM: 'cat:total' } });
    expect(host?.querySelector('h1')?.textContent).toContain('Δύναμη');
    expect(host?.querySelector('[data-tip="Πάτα ★ για να κρατήσεις όριο"]')).not.toBeNull();
    expect(text()).not.toContain('% της δύναμης');
  });
  it('«Πίνακας» shows the table of the numbers', async () => {
    await show({ start: { anaM: 'cat:absent' } });
    await settle();
    await press(byText('button', 'Πίνακας'));
    expect(host?.querySelector('table')).not.toBeNull();
  });
  it('the limit of a followed measure is ONE setFollow with the limit on its tile', async () => {
    const wire = await show({ start: { anaM: 'cat:absent' } });
    await settle();
    const sel = host?.querySelector('[aria-label="Όριο"]');
    await press(sel);
    const opt = [...document.body.querySelectorAll('[role="option"]')].find((o) => o.textContent !== 'Χωρίς όριο');
    await press(opt);
    const cmd = wire.runs.at(-1) as Extract<Command, { t: 'setFollow' }>;
    expect(cmd.t).toBe('setFollow');
    expect(cmd.tiles.find((t) => t.measure === 'cat:absent')?.limit?.side).toBe('max');
  });
});

describe('the page of one measure, layout B (Michael 17/12)', () => {
  it('«Στελέχη απόντες» shows three equal cards and «Ποιοι είναι» with the kind of each absence', async () => {
    await show({ state: cadreWorld(), start: { anaM: 'cat:cadre-away' } });
    await settle();
    expect(host?.querySelector('.an__mpcards')?.children).toHaveLength(3); // number, «Γιατί άλλαξε», «Ανά βαθμό»
    expect(text()).toContain('Γιατί άλλαξε');
    expect(text()).toContain('Ανά βαθμός');
    const rows = [...(host?.querySelectorAll('.an__wtable tbody tr') ?? [])].map((r) => r.textContent);
    expect(text()).toContain('Ποιοι είναι (2)');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('Κανονική άδεια');
    expect(host?.querySelector('.an__wtable thead')?.textContent).toContain('Είδος');
  });
  it('a measure with no person behind it says so, only once the answers are here', async () => {
    await show({ start: { anaM: 'cat:papers' } });
    await settle();
    expect(text()).toContain('Αυτός ο δείκτης δεν έχει άτομα');
    expect(host?.querySelector('.an__wtable')).toBeNull();
  });
  it('a ΗΚΑΙ number lists its people from the ΗΚΑΙ of the day, like its tile', async () => {
    await show({ start: { anaM: 'cat:total' } });
    await settle();
    expect(text()).toMatch(/Ποιοι είναι \(\d+\)/);
    expect(host?.querySelector('.an__wtable thead')?.textContent).toContain('Στην ΗΚΑΙ');
    expect(text()).toContain('όπως τους μετρά η ΗΚΑΙ');
  });
});
