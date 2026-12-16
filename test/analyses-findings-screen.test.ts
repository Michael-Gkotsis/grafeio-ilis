// @vitest-environment jsdom
// «Αναλύσεις» L25.16: the strip «Η εικόνα της Ίλης» on the home, the list page and the page of a rule, with the worker behind a
// fake `analysisFindings` that runs the real rules.
//
// Purpose: at most 3 findings in tone order after the cards; none = no strip; «Όλα (n) ›» opens the list; «Γιατί;» opens the rule
//   and a changed number saves ONE rule entry; «Κρύψε» saves one entry with the key and the numbers; a hidden finding stays
//   out of the strip; a limit breaks into a finding; another office has no «Κρύψε»; the findings are asked after the first
//   paint, one at a time.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnaDef, TileDef } from '../src/core/analytics/defs';
import { stateFindings } from '../src/core/analytics/findingsState';
import { runQuery } from '../src/core/analytics/query';
import { hideKey, type RuleDef } from '../src/core/analytics/ruleDefs';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { FIRST_PIC_MS } from '../src/renderer/pages/analyses/model/queue';
import { hideFinding, numberOf, patchRule, showFinding } from '../src/renderer/pages/analyses/model/ruleEdit';
import { limitInputs, ruleWords, stripLine } from '../src/renderer/pages/analyses/model/findingsView';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const base: AppState = fakeState(16);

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
  rules: string[];
  runs: Command[];
  live: number;
  maxLive: number;
  firstAt: number;
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
const settle = async () => {
  await act(async () => new Promise((r) => setTimeout(r, FIRST_PIC_MS * 2 + 40)));
  for (let i = 0; i < 6; i++) await act(async () => new Promise((r) => setTimeout(r, 15)));
  await flush();
};
const tile = (measure: string, value: number, order: number): TileDef => ({
  id: 't' + order,
  kind: 'tile',
  measure,
  colour: 'dark',
  under: ['change'],
  press: 'measure',
  where: ['analyses'],
  order,
  big: true,
  limit: { value, side: 'min' },
});
const withDefs = (anaDefs: AnaDef[]): AppState => ({ ...base, anaDefs });
const noDutyOff: RuleDef = { id: 'rule:noDuty', kind: 'rule', rule: 'noDuty', on: false };
const emptyOff: RuleDef = { id: 'rule:emptyTomorrow', kind: 'rule', rule: 'emptyTomorrow', on: false };

async function show(opts: { scope?: Partial<ScopeValue>; state?: AppState } = {}): Promise<Wire> {
  const wire: Wire = { rules: [], runs: [], live: 0, maxLive: 0, firstAt: 0 };
  const st = opts.state ?? base;
  const t0 = Date.now();
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (_s: string, q: Parameters<typeof runQuery>[1]) => runQuery(st, q),
    analysisFindings: async (_s: string, rule: 'emptyTomorrow' | 'roomMean' | 'noDuty', set: never, today: string) => {
      wire.rules.push(rule);
      if (!wire.firstAt) wire.firstAt = Date.now() - t0;
      wire.live += 1;
      wire.maxLive = Math.max(wire.maxLive, wire.live);
      await new Promise((r) => setTimeout(r, 1));
      wire.live -= 1;
      return { ok: true, findings: stateFindings(rule, st, today, set) };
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
            {},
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
  [...(host?.querySelectorAll(sel) ?? [])].find((e) => e.textContent?.includes(t));
const strip = () => [...(host?.querySelectorAll('.an__fstrip [data-finding]') ?? [])];

describe('the strip on the home', () => {
  it('is not there at the first paint; the rules are asked after it, one at a time, and the worst finding is first', async () => {
    const wire = await show();
    expect(host?.querySelector('.an__fstrip')).toBeNull();
    expect(wire.rules).toEqual([]);
    await settle();
    expect(wire.rules).toEqual(['emptyTomorrow', 'roomMean', 'noDuty']);
    expect(wire.maxLive).toBe(1);
    expect(strip().map((e) => e.getAttribute('data-finding'))).toEqual(['emptyTomorrow:2026-10-16', 'noDuty']);
    expect(host?.querySelector('.an__fstrip')?.textContent).toContain('1 θέλει προσοχή · 1 να το ξέρεις');
    expect(host?.querySelector('.an__fstrip')?.textContent).toContain('Αύριο, Παρ 16/10, μένουν 15 κενές θέσεις');
    expect(text()).toContain('Όλα (2) ›');
    // the cards are still there, under the strip
    expect(host?.querySelectorAll('.an__mcard')).toHaveLength(6);
  });
  it('no finding = no strip, and a rule that is off is not asked', async () => {
    const wire = await show({ state: withDefs([noDutyOff, emptyOff]) });
    await settle();
    expect(wire.rules).toEqual(['roomMean']);
    expect(host?.querySelector('.an__fstrip')).toBeNull();
  });
  it('a limit that is broken is a finding with the sentence of the card; 4 findings show 3, worst first, «Όλα (4)»', async () => {
    const wire = await show({ state: withDefs([tile('cat:total', 99999, 1), tile('cat:avail', 99999, 2)]) });
    await settle();
    expect(wire.rules).toHaveLength(3);
    const keys = strip().map((e) => e.getAttribute('data-finding'));
    expect(keys).toHaveLength(3);
    expect(keys.every((k) => k !== 'noDuty')).toBe(true);
    expect(text()).toContain('Όλα (4) ›');
    expect(text()).toContain('κάτω από το όριό σου 99.999');
  });
  it('a hidden finding is not on the strip, and the line says so; a changed number shows it again', async () => {
    const f = stateFindings('noDuty', base, TODAY, { on: true, num: 1, days: 10, tone: 'warn', hide: [] })[0];
    const hid: RuleDef = { id: 'rule:noDuty', kind: 'rule', rule: 'noDuty', on: true, hide: [hideKey(f)] };
    await show({ state: withDefs([hid]) });
    await settle();
    expect(strip().map((e) => e.getAttribute('data-finding'))).toEqual(['emptyTomorrow:2026-10-16']);
    expect(host?.querySelector('.an__fstrip')?.textContent).toContain('1 κρυμμένο');
    root && act(() => root?.unmount());
    host?.remove();
    const old: RuleDef = { ...hid, hide: ['noDuty@99'] };
    await show({ state: withDefs([old]) });
    await settle();
    expect(strip().map((e) => e.getAttribute('data-finding'))).toEqual(['emptyTomorrow:2026-10-16', 'noDuty']);
  });
  it('«Κρύψε» saves ONE rule entry with the key and the numbers of the finding', async () => {
    const wire = await show();
    await settle();
    await press(byText('.an__finding[data-finding="noDuty"] button', 'Κρύψε'));
    expect(wire.runs).toHaveLength(1);
    const c = wire.runs[0] as Extract<Command, { t: 'saveDef' }>;
    expect(c.def).toEqual({ id: 'rule:noDuty', kind: 'rule', rule: 'noDuty', on: true, hide: ['noDuty@16'] });
  });
  it('another office shows the strip with no «Κρύψε»', async () => {
    await show({ scope: { office: { id: 'a', level: 'company', name: '2ος Λόχος' } } });
    await settle();
    expect(strip().length).toBeGreaterThan(0);
    expect(byText('.an__fstrip button', 'Κρύψε')).toBeUndefined();
  });
});

describe('the list and the rule', () => {
  it('«Όλα» opens the list with the findings and the rules (no offices below: no «Παλιά στοιχεία γραφείου»); «‹ Τι παρακολουθώ» comes back', async () => {
    await show();
    await settle();
    await press(byText('button', 'Όλα (2)'));
    expect(text()).toContain('Η εικόνα της Ίλης');
    expect(host?.querySelectorAll('.an__fgrid [data-finding]')).toHaveLength(2);
    expect(host?.querySelectorAll('.an__frule')).toHaveLength(4);
    expect(host?.querySelector('[data-rule="oldOffice"]')).toBeNull();
    expect(host?.querySelector('[data-rule="noDuty"]')?.textContent).toContain('10 μέρες');
    expect(host?.querySelectorAll('.an__mcard')).toHaveLength(0);
    await press(byText('button', '‹ Τι παρακολουθώ'));
    expect(host?.querySelectorAll('.an__mcard')).toHaveLength(6);
  });
  it('a switch of a rule saves ONE entry with on false', async () => {
    const wire = await show();
    await settle();
    await press(byText('button', 'Όλα (2)'));
    await press(host?.querySelector('[aria-label="Ισχύει: Στρατιώτες χωρίς υπηρεσία"]'));
    expect(wire.runs).toHaveLength(1);
    expect((wire.runs[0] as Extract<Command, { t: 'saveDef' }>).def).toEqual({
      id: 'rule:noDuty',
      kind: 'rule',
      rule: 'noDuty',
      on: false,
    });
  });
  it('«Γιατί;» opens the rule with its numbers and the people; a typed number saves ONE entry', async () => {
    const wire = await show();
    await settle();
    await press(byText('.an__finding[data-finding="noDuty"] button', 'Γιατί;'));
    expect(text()).toContain('Πώς το βρήκε η εφαρμογή');
    expect(text()).toContain('Δείξε στρατιώτες που δεν έχουν υπηρεσία εδώ και 10 μέρες');
    expect(text()).toContain('Ποιοι είναι (16)');
    expect(text()).toContain('δεν «μαντεύει»');
    const box = host?.querySelector('input[aria-label^="Δείξε στρατιώτες"]') as HTMLInputElement;
    expect(box.value).toBe('10');
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      set?.call(box, '20');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      box.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    await flush();
    expect(wire.runs).toHaveLength(1);
    expect((wire.runs[0] as Extract<Command, { t: 'saveDef' }>).def).toEqual({
      id: 'rule:noDuty',
      kind: 'rule',
      rule: 'noDuty',
      on: true,
      days: 20,
    });
  });
  it('a bad text in a number box goes back and saves nothing', async () => {
    const wire = await show();
    await settle();
    await press(byText('.an__finding[data-finding="noDuty"] button', 'Γιατί;'));
    const box = host?.querySelector('input[aria-label^="Δείξε στρατιώτες"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, 'abc');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      box.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    await flush();
    expect(wire.runs).toHaveLength(0);
    expect(box.value).toBe('10');
  });
});

describe('the words and the changes (pure)', () => {
  const defs: AnaDef[] = [];
  const f = stateFindings('noDuty', base, TODAY, { on: true, num: 1, days: 10, tone: 'warn', hide: [] })[0];
  it('hide, show again and patch write one entry each', () => {
    expect(hideFinding(defs, f)).toEqual({
      id: 'rule:noDuty',
      kind: 'rule',
      rule: 'noDuty',
      on: true,
      hide: ['noDuty@16'],
    });
    const hid = hideFinding(defs, f);
    expect(showFinding([hid], f).hide).toEqual([]);
    expect(patchRule([hid], 'noDuty', { tone: 'bad' })).toEqual({ ...hid, tone: 'bad' });
    // hiding the same finding again with other numbers replaces the old key
    expect(hideFinding([hid], { ...f, sig: '20' }).hide).toEqual(['noDuty@20']);
  });
  it('a number box takes whole numbers from the least to 365', () => {
    expect(numberOf(' 12 ', 1)).toBe(12);
    expect(numberOf('0', 1)).toBeNull();
    expect(numberOf('1.5', 1)).toBeNull();
    expect(numberOf('366', 1)).toBeNull();
    expect(numberOf('', 1)).toBeNull();
  });
  it('the line of the strip and the rule in words', () => {
    expect(stripLine([f], 0)).toBe('1 να το ξέρεις');
    expect(stripLine([], 2)).toBe('2 κρυμμένα');
    expect(ruleWords('noDuty', { on: true, num: 2, days: 7, tone: 'warn', hide: [] })).toBe(
      'Δείξε στρατιώτες που δεν έχουν υπηρεσία εδώ και 7 μέρες όταν είναι τουλάχιστον 2 άτομα',
    );
    expect(ruleWords('emptyTomorrow', { on: true, num: 1, days: 0, tone: 'bad', hide: [] })).toBe(
      'Δείξε όταν αύριο μένουν τουλάχιστον 1 κενή θέση',
    );
    expect(ruleWords('noDuty', { on: true, num: 1, days: 1, tone: 'warn', hide: [] })).toBe(
      'Δείξε στρατιώτες που δεν έχουν υπηρεσία εδώ και 1 μέρα όταν είναι τουλάχιστον 1 άτομο',
    );
    expect(ruleWords('measureLimit', { on: true, num: 0, days: 0, tone: 'bad', hide: [] })).toContain(
      'όριο που έβαλες',
    );
  });
  it('limit inputs: only a followed measure with a limit', () => {
    const def = {
      id: 'd1',
      name: 'Α',
      per: 'day',
      limit: { value: 5, side: 'min' },
      base: { source: 'people', measure: { kind: 'count' } },
    } as never;
    const none = { id: 'd2', name: 'Β', per: 'day', base: { source: 'people', measure: { kind: 'count' } } } as never;
    const r = limitInputs(
      [
        { def, value: 3 },
        { def: none, value: 4 },
      ],
      { from: '2026-10-01', to: TODAY },
    );
    expect(r.map((x) => [x.id, x.value, x.unit])).toEqual([['d1', 3, '']]);
  });
});
