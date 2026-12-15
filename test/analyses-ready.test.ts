// @vitest-environment jsdom
// «Αναλύσεις» L25.5: the six ready analyses on the screen: the cards, the page of parts, the editor from a part, the Excel.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Result } from '../src/core/analytics/types';
import type { AnalysisSheet } from '../src/shared/ipc/analysis';
import { READY_SETS } from '../src/core/analytics/ready';
import { officeRow } from '../src/core/org';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { inlineStyles, STYLE_PROPS, svgPng } from '../src/renderer/pages/analyses/model/svgPng';
import { FIRST_PIC_MS } from '../src/renderer/pages/analyses/model/gallery';
import { plainOf, spanWords } from '../src/renderer/pages/analyses/model/sheetOf';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const state: AppState = { ...fakeState(16), analyses: [] };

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
  exported: { title: string; parts: AnalysisSheet[]; date: string }[];
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
/** The gallery waits `FIRST_PIC_MS` before its first question (it paints first); then the pictures come. */
const pics = async () => {
  await act(async () => new Promise((r) => setTimeout(r, FIRST_PIC_MS + 20)));
  await flush();
};
async function show(
  opts: { scope?: Partial<ScopeValue>; answer?: (scope: string, q: Query) => Promise<Result>; home?: boolean } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [], exported: [] };
  const api = mockApi();
  (window as unknown as { api: unknown }).api = {
    ...api,
    exportAnalysis: async (title: string, parts: AnalysisSheet[], date: string) => {
      wire.exported.push({ title, parts, date });
      return { ok: true as const, file: 'x.xlsx', warnings: [] };
    },
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      return opts.answer ? opts.answer(scope, q) : runQuery(state, q);
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-10-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.runs.push(c);
      return state;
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
          React.createElement(StatefulNav, null, React.createElement(ToastProvider, null, React.createElement(AnalysesScreen))),
        ),
      ),
    );
  });
  await flush();
  // L25.12: the screen opens on «Τα μεγέθη μου»; these tests are about the old gallery, which «Νέα ερώτηση…» opens
  if (!opts.home) {
    const ask = [...document.body.querySelectorAll('button')].find((e) => e.textContent?.includes('Νέα ερώτηση…'));
    await act(async () => {
      ask?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();
  }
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
// the dialogs are drawn in a portal on `document.body`, outside `host`
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));

describe('the ready analyses on the screen', () => {
  it('the gallery shows the six cards above the questions, and asks nothing for them', async () => {
    const wire = await show();
    expect(host!.querySelectorAll('.an__rcard')).toHaveLength(6);
    expect(text()).toContain('Έτοιμες αναλύσεις');
    expect(host?.querySelector('.an__rcard-title')?.textContent).toBe('Δύναμη και στελέχωση');
    expect(wire.asked).toHaveLength(0);
  });
  it('a card opens the page with one block for each part; the strength part has one row with the numbers of officeRow', async () => {
    const wire = await show();
    await press(host?.querySelector('[data-ready="strength"] .an__card-open'));
    await pics();
    await pics();
    await pics();
    const set = READY_SETS[0];
    expect(host!.querySelectorAll('.an__rpart')).toHaveLength(set.parts.length);
    expect(host?.querySelector('.an__sentence')).toBeNull();
    const strength = host!.querySelector('[data-part="strength-table"]');
    const cells = [...strength!.querySelectorAll('tbody tr td')].map((c) => c.textContent);
    const row = officeRow(state, TODAY);
    expect(strength!.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(cells.slice(0, 4)).toEqual([row.total, row.apo, row.kol, row.avail].map(String));
    expect(host?.querySelector('[data-part="strength-rank"] svg')).not.toBeNull();
    expect(wire.asked.length).toBeGreaterThanOrEqual(3);
    expect(wire.asked.every((a) => a.scope === 'own')).toBe(true);
  });
  it('«Άνοιξε στην επεξεργασία» opens the query of the part in the sentence', async () => {
    await show();
    await press(host?.querySelector('[data-ready="strength"] .an__card-open'));
    await pics();
    await pics();
    await pics();
    await press(byText('[data-part="strength-rank"] button', 'Άνοιξε στην επεξεργασία'));
    expect(host?.querySelector('.an__sentence')).not.toBeNull();
    expect(host?.querySelector('[aria-label="Πρώτη ομάδα"]')?.textContent).toContain('Βαθμός');
  });
  it('«Αποθήκευση σε Excel» sends one sheet for each part with the heads and rows', async () => {
    const wire = await show();
    await press(host?.querySelector('[data-ready="quality"] .an__card-open'));
    for (let i = 0; i < 6; i++) await pics();
    await press(byText('button', 'Αποθήκευση σε Excel'));
    expect(wire.exported).toHaveLength(1);
    const [e] = wire.exported;
    expect(e.title).toBe('Έλεγχος στοιχείων');
    expect(e.date).toBe(TODAY);
    // «Στοιχεία κάθε γραφείου» is only in «Όλη η Μονάδα»
    expect(e.parts.map((p) => p.title)).toEqual([
      'Στρατιώτες χωρίς θάλαμο',
      'Στρατιώτες χωρίς ΕΣΣΟ',
      'Στρατιώτες χωρίς αριθμό όπλου',
    ]);
    expect(e.parts.every((p) => p.heads.length >= 2 && p.rows.length >= 1)).toBe(true);
  });
  it('a read-only scope opens the page and may save to Excel', async () => {
    const wire = await show({ scope: { office: { id: 'a', level: 'company', name: '2ος Λόχος' } } });
    await press(host?.querySelector('[data-ready="strength"] .an__card-open'));
    for (let i = 0; i < 6; i++) await pics();
    await press(byText('button', 'Αποθήκευση σε Excel'));
    expect(wire.exported[0]?.parts[0].rows[0][0]).toBe('2ος Λόχος');
  });
});

describe('svgPng style copy', () => {
  it('writes the computed style of every element onto the matching element of the clone', () => {
    const doc = document.implementation.createHTMLDocument('x');
    const host = doc.createElement('div');
    host.innerHTML = '<svg><g><rect class="r"/></g><text>a</text></svg>';
    const svg = host.firstElementChild as SVGSVGElement;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const seen: string[] = [];
    inlineStyles(svg, clone, (e) => {
      seen.push(e.tagName.toLowerCase());
      return { getPropertyValue: (p: string) => (p === 'fill' ? 'red' : '') } as CSSStyleDeclaration;
    });
    expect(seen).toEqual(['svg', 'g', 'rect', 'text']);
    const style = clone.querySelector('rect')?.getAttribute('style') ?? '';
    expect(style).toContain('fill:red');
    expect(STYLE_PROPS.every((p) => style.includes(p + ':'))).toBe(true);
    expect(svg.querySelector('rect')?.getAttribute('style')).toBeNull();
  });
  it('gives null in jsdom (no canvas) instead of throwing', async () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    expect(await svgPng(svg)).toBeNull();
  });
});

describe('the table of a part on paper', () => {
  it('names a Ναι / Όχι column by its field and says the days of the numbers', () => {
    const q: Query = {
      source: 'duties',
      range: { from: '2026-10-01', to: '2026-10-31' },
      filters: [],
      by: [{ field: 'room' }, { field: 'holiday' }],
      measure: { kind: 'count' },
    };
    const r = runQuery(state, q);
    if (!r.ok) throw new Error(r.error);
    const t = plainOf(q, r);
    expect(t.heads.slice(1, -1).every((h) => h.startsWith('ΣΚ ή αργία: '))).toBe(true);
    expect(spanWords(q)).toBe('01/10/2026 – 31/10/2026');
    expect(spanWords({ ...q, range: { from: '2026-10-01', to: '2026-10-01' } })).toBe('01/10/2026');
  });
});
