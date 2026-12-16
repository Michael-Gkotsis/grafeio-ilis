// @vitest-environment jsdom
// «Αναλύσεις» (L25.4a, flow of L25.13a): the screen with the engine behind a fake `analysisRun`: a kind opens the steps with
// a live answer, a kept analysis opens its answer, a press on a bar lists the people, a read-only scope has no save, and an
// older answer never replaces a newer one.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Result, SavedAnalysis } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { FIRST_PIC_MS } from '../src/renderer/pages/analyses/model/queue';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const RANGE = { from: '2026-10-01', to: TODAY };
const byRoom: Query = { source: 'people', range: RANGE, by: [{ field: 'room' }], measure: { kind: 'count' } };
const byRank: Query = { source: 'people', range: RANGE, by: [{ field: 'rank' }], measure: { kind: 'count' } };
const kept: SavedAnalysis[] = [
  { id: 'a1', name: 'Στρατιώτες ανά θάλαμο', query: byRoom, chart: 'auto', made: '2026-10-01' },
  { id: 'a2', name: 'Στρατιώτες ανά βαθμό', query: byRank, chart: 'auto', made: '2026-10-02' },
];
const state: AppState = { ...fakeState(16), analyses: kept };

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
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
/** The home waits `FIRST_PIC_MS` before its first question (it paints first); then the answers come. */
const pics = async () => {
  await act(async () => new Promise((r) => setTimeout(r, FIRST_PIC_MS + 20)));
  await flush();
};
async function show(
  opts: { scope?: Partial<ScopeValue>; answer?: (scope: string, q: Query) => Promise<Result>; home?: boolean } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [] };
  const api = mockApi();
  (window as unknown as { api: unknown }).api = {
    ...api,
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
  // L25.12: the screen opens on «Τι παρακολουθώ»; these tests are about the start page, which «Νέα ερώτηση…» opens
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
/** A card of the start page. */
const kind = (id: string) => press(host?.querySelector('[data-kind="' + id + '"]'));
/**
 * The old start of the card «Ποιοι…» (the soldiers with no weapon as ONE number): since L25.14b that card opens the table of
 * people, so the same steps are made by hand from «Πόσοι είναι…» (the source, the filter, the chart), ending on step 1.
 */
const whoSteps = async () => {
  await kind('howMany');
  await press(byText('.an__opt', 'Στρατιώτες'));
  await press(byText('.an__step', 'Ποιες / Ποιοι'));
  await press(byText('.an__add', '+ μόνο…'));
  await press(byText('.an__field', 'Έχει όπλο'));
  await press(byText('.an__yesno button', 'Όχι'));
  await press(byText('.an__step', 'Πώς φαίνεται'));
  await press(byText('.an__opt', 'Ένας αριθμός'));
  await press(byText('.an__step', 'Τι μετράς'));
};
/** A button whose whole text is `t`. */
const exact = (t: string) => [...document.body.querySelectorAll('button')].find((e) => e.textContent?.trim() === t);
/** The row of the lists of the start page. */
const row = (t: string) => byText('.an__qrow', t);
/** The steps: «Επόμενο ›» until the last one, then «Δες την απάντηση». */
const toAnswer = async () => {
  await press(byText('.an__step', 'Πώς φαίνεται'));
  await press(exact('Δες την απάντηση'));
};

describe('the screen «Αναλύσεις»', () => {
  it('a kind opens the steps: the sentence, five chips, the first step and the live answer with its line and note', async () => {
    const wire = await show();
    await whoSteps();
    expect(host?.querySelector('.an__qs')?.textContent).toContain('Πόσοι στρατιώτες');
    expect([...host!.querySelectorAll('.an__step')].map((b) => b.textContent?.replace(/^[\d✓]/, '').split(':')[0])).toEqual([
      'Τι μετράς',
      'Ποιες / Ποιοι',
      'Πώς να τις χωρίσω',
      'Για πότε',
      'Πώς φαίνεται',
    ]);
    expect(host?.querySelector('.an__step.is-on')?.getAttribute('aria-current')).toBe('step');
    expect(text()).toContain('1. Τι μετράς');
    expect(text()).toContain('Η απάντηση μέχρι τώρα');
    const last = wire.asked[wire.asked.length - 1];
    expect(last.scope).toBe('own');
    expect(last.q.source).toBe('people');
    expect(last.q.filters).toEqual([{ op: 'is', field: 'hasWeapon', value: false }]);
    expect(host?.querySelector('.stile')).not.toBeNull();
    expect(host?.querySelector('.an__say')?.textContent).toMatch(/^Σύνολο: \d+\.$/);
    await press(byText('.an__link', 'Ποιοι είναι'));
    expect(host?.querySelectorAll('.an__who li').length).toBeGreaterThan(0);
  });
  it('a kept analysis opens its answer; a press on a bar lists the people behind it at the right', async () => {
    const wire = await show();
    await press(row('ανά θάλαμο'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'room' }]);
    expect(host?.querySelector('h1')?.textContent).toBe('Στρατιώτες ανά θάλαμο');
    const bars = [...host!.querySelectorAll('svg [role="button"]')];
    expect(bars.length).toBe(8);
    await press(bars[0]);
    // 16 people over 8 rooms: two in every room; the biggest first, so the list is the first bar's cell
    expect(host!.querySelectorAll('.an__answer-grid .an__who li')).toHaveLength(2);
    expect(text()).toContain('Ποιοι είναι: Θάλαμος: Θ1 (2)');
    expect(text()).toContain('Οι ράβδοι ξεκινούν από το 0.');
  });
  it('a choice of a step changes the question at once; «Μόνο όσα διαλέγω» adds a filter chip', async () => {
    const wire = await show();
    await whoSteps();
    await press(byText('.an__step', 'Πώς να τις χωρίσω'));
    await press(byText('.an__opt', 'Ανά Θάλαμος'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'room' }]);
    expect(host?.querySelectorAll('svg [role="button"]').length).toBe(8);
    await press(byText('.an__step', 'Ποιες / Ποιοι'));
    await press(byText('.an__opt', 'Όλα, χωρίς φίλτρο'));
    expect(wire.asked[wire.asked.length - 1].q.filters).toBeUndefined();
    await press(byText('.an__add', '+ μόνο…'));
    await press(byText('.an__field', 'Έχει όπλο'));
    await press(byText('.an__yesno button', 'Ναι'));
    expect(host?.querySelector('.an__chip')?.textContent).toContain('Έχει όπλο: Ναι');
    expect(wire.asked[wire.asked.length - 1].q.filters).toEqual([{ op: 'is', field: 'hasWeapon', value: true }]);
    await press(host?.querySelector('.an__chip-x'));
    expect(host?.querySelector('.an__chip')).toBeNull();
    expect(wire.asked[wire.asked.length - 1].q.filters).toBeUndefined();
  });
  it('a part of the sentence opens its step, and a step that was opened shows ✓', async () => {
    await show();
    await whoSteps();
    await press(byText('.an__qs-part', 'από 01/10'));
    expect(text()).toContain('4. Για πότε');
    expect(host?.querySelector('.an__step.is-on')?.textContent).toContain('Για πότε');
    expect(host?.querySelector('.an__step.is-done')?.textContent).toContain('✓');
    expect(host?.querySelector('.an__step.is-done')?.textContent).toContain('Τι μετράς');
  });
  it('the table kind lists every number as a button that opens its people', async () => {
    await show();
    await press(row('ανά βαθμό'));
    await press(byText('.an__seg-btn', 'Πίνακας'));
    // two ranks and the «Σύνολο» row
    const nums = host!.querySelectorAll('.an__mx-b');
    expect(nums.length).toBe(3);
    await press(nums[0]);
    expect(host?.querySelectorAll('.an__who li').length).toBeGreaterThan(0);
  });
  it('the table is a matrix: totals, a press on a total lists everybody, a cell choice asks a new question, the look stays', async () => {
    const wire = await show();
    await press(row('ανά βαθμό'));
    await press(byText('.an__seg-btn', 'Πίνακας'));
    // a second group makes it a matrix
    const pick = [...document.body.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Στήλες');
    await press(pick);
    await press(byText('[role="option"], .ui-dd__opt', 'Ανά Θάλαμος'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'rank' }, { field: 'room' }]);
    const t = runQuery(state, wire.asked[wire.asked.length - 1].q);
    if (!t.ok) throw new Error(t.error);
    const heads = [...host!.querySelectorAll('.an__mx-hc')].map((h) => h.textContent);
    expect(heads[heads.length - 1]).toBe('Σύνολο');
    expect(heads).toHaveLength(t.cols.length + 1);
    // the grand total on the screen is the total of the table (never added again on the screen)
    const sums = [...host!.querySelectorAll('.an__mx-c--sum .an__mx-b')];
    expect(sums[sums.length - 1].textContent).toBe(String(t.total));
    expect(host?.querySelector('.an__mx-legend')?.textContent).toContain('χρώμα: από');
    await press(sums[sums.length - 1]);
    expect(host?.querySelectorAll('.an__who li').length).toBe(t.total);
    expect(text()).toContain('Ποιοι είναι: Σύνολο');
    // «% της γραμμής» is a new question with the share measure; the look (colour off) survives the new answer
    await press(byText('.an__seg-btn', 'Χρώμα'));
    await press(byText('.an__seg-btn', '% της γραμμής'));
    expect(wire.asked[wire.asked.length - 1].q.measure).toEqual({ kind: 'shareRow', of: { kind: 'count' } });
    expect(host?.querySelector('.an__mx-legend')).toBeNull();
    expect(host?.querySelector('.an__seg-btn.is-on')?.textContent).toBeTruthy();
    // the small charts: one card for each row, a press on a bar opens its people
    await press(byText('.an__seg-btn', 'Μικρά γραφήματα'));
    expect(host?.querySelectorAll('.an__sm-card').length).toBe(t.rows.length);
    await press(host?.querySelector('.an__sm-bar'));
    expect(text()).toContain('Ποιοι είναι: Βαθμός');
  });
  it('a chart that does not fit is grey on the answer page and says why', async () => {
    await show();
    await press(row('ανά βαθμό'));
    const line = byText('.an__seg-btn', 'Γραμμές');
    expect(line?.getAttribute('aria-disabled')).toBe('true');
    expect(line?.getAttribute('aria-label')).toContain('ανά μέρα, εβδομάδα ή μήνα');
    expect(line?.getAttribute('data-tip')).toContain('ανά μέρα, εβδομάδα ή μήνα');
    expect(host?.querySelector('.an__why')?.textContent).toContain('Γραμμές: ανά μέρα, εβδομάδα ή μήνα');
    await press(line);
    expect(host?.querySelector('.an__seg-btn.is-on')?.textContent).toContain('Στήλες');
  });
  it('save asks a name the first time and sends ONE saveAnalysis command; a kept one is saved at once', async () => {
    const wire = await show();
    await whoSteps();
    await toAnswer();
    expect(byText('button', 'Μετονομασία')).toBeUndefined();
    await press(exact('Αποθήκευση'));
    const input = document.body.querySelector('input[aria-label="Όνομα της ανάλυσης"]') as HTMLInputElement;
    expect(input.value).toBe('Πόσοι στρατιώτες');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'Η δύναμη μου');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(byText('.ui-dialog__foot button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(1);
    const cmd = wire.runs[0] as Extract<Command, { t: 'saveAnalysis' }>;
    expect(cmd.t).toBe('saveAnalysis');
    expect(cmd.a).toMatchObject({ name: 'Η δύναμη μου', chart: 'tiles', made: TODAY, query: { source: 'people' } });
    expect(cmd.a.id).toMatch(/^an/);
  });
  it('a kept analysis offers rename, copy and delete in its menu (delete asks first)', async () => {
    const wire = await show();
    await press(row('ανά βαθμό'));
    await press(byText('button', 'Περισσότερα'));
    expect(['Μετονομασία', 'Αντιγραφή', 'Διαγραφή…'].every((b) => !!byText('[role="menuitem"]', b))).toBe(true);
    await press(byText('[role="menuitem"]', 'Διαγραφή…'));
    expect(document.body.textContent).toContain('Διαγραφή: Στρατιώτες ανά βαθμό');
    expect(wire.runs).toHaveLength(0);
    await press(byText('.ui-dialog__foot button', 'Διαγραφή'));
    expect(wire.runs).toEqual([{ t: 'deleteAnalysis', id: 'a2' }]);
  });
  it('in another office the list opens, the question runs on that office, and there is no save, rename, delete or copy', async () => {
    const office = { id: 'co-2', level: 'company' as const, name: '2ος Λόχος' };
    const wire = await show({ scope: { office } });
    await press(row('ανά θάλαμο'));
    expect(wire.asked[wire.asked.length - 1].scope).toBe('co-2');
    expect(host?.querySelector('h1')?.textContent).toBe('Στρατιώτες ανά θάλαμο');
    expect(exact('Αποθήκευση')).toBeUndefined();
    expect(byText('button', 'Περισσότερα')).toBeUndefined();
    expect(exact('Αποθήκευση σε Excel')).toBeDefined();
    expect(wire.runs).toHaveLength(0);
  });
  it('«Όλη η Μονάδα» asks for the scope ALL and offers the field «Γραφείο»', async () => {
    const wire = await show({ scope: { all: [{ id: 'co-1', level: 'company', name: '1ος Λόχος' }] } });
    await whoSteps();
    expect(wire.asked[wire.asked.length - 1].scope).toBe('ALL');
    await press(byText('.an__step', 'Πώς να τις χωρίσω'));
    expect(byText('.an__opt', 'Ανά Λόχος / Ίλη')?.getAttribute('aria-disabled')).toBeNull();
  });
  it('an error of the engine is shown as the Greek sentence and the old chart goes', async () => {
    await show({ answer: async () => ({ ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' }) });
    await whoSteps();
    expect(host?.querySelector('.an__error')?.textContent).toBe('Δεν υπάρχει αντίγραφο αυτού του γραφείου.');
    expect(host?.querySelector('.stile')).toBeNull();
  });
  it('an older answer that comes late never replaces the newer one', async () => {
    let freeSlow: () => void = () => {};
    const slow = new Promise<void>((r) => {
      freeSlow = r;
    });
    await show({
      answer: async (_s, q) => {
        if (q.by?.[0]?.field === 'room') await slow;
        return runQuery(state, q);
      },
    });
    await press(row('ανά θάλαμο')); // slow
    await press(byText('button', '‹ Οι ερωτήσεις μου'));
    await press(row('ανά βαθμό')); // fast, and newer
    expect(host?.querySelector('h1')?.textContent).toBe('Στρατιώτες ανά βαθμό');
    await act(async () => freeSlow());
    await flush();
    expect(text()).not.toContain('Υπολογισμός…');
    const marks = [...host!.querySelectorAll('svg [role="button"]')].map((m) => m.getAttribute('aria-label'));
    // the bars are the ranks (ΔΝΕΑΣ, ΣΤΡ), not the eight rooms
    expect(marks).toHaveLength(2);
  });
  it('«Νέα ερώτηση…» opens the start page: six kinds, the kept and frequent questions, the six ready analyses, and asks nothing', async () => {
    const wire = await show();
    expect(text()).toContain('Τι θέλεις να μάθεις;');
    expect(host!.querySelectorAll('.an__kind6')).toHaveLength(6);
    expect(text()).toContain('Οι ερωτήσεις μου');
    expect(text()).toContain('Συχνές ερωτήσεις');
    expect(host!.querySelectorAll('.an__rcard')).toHaveLength(6);
    expect(host?.querySelector('.an__qs')).toBeNull();
    // 2 kept + 6 frequent
    expect(host!.querySelectorAll('.an__qrow')).toHaveLength(8);
    expect(text()).toMatch(/Όλες \(\d+\)/);
    await pics();
    expect(wire.asked).toHaveLength(0);
  });
  it('«Όλες (N)» lists every ready question by group, and a ready question opens its answer', async () => {
    const wire = await show();
    await press(byText('.an__link', 'Όλες ('));
    expect(host!.querySelectorAll('.an__qgroup').length).toBeGreaterThanOrEqual(7);
    expect(host!.querySelectorAll('.an__qrow').length).toBeGreaterThanOrEqual(30);
    await press(row('Πόσες φορές έγινε κάθε υπηρεσία;'));
    const last = wire.asked[wire.asked.length - 1].q;
    expect(last.source).toBe('duties');
    expect(last.by).toEqual([{ field: 'service' }]);
    expect(last.range).toEqual({ from: '2026-10-01', to: TODAY });
    expect(host?.querySelector('h1')?.textContent).toBe('Πόσες υπηρεσίες, ανά «Υπηρεσία»');
    await press(byText('button', '‹ Οι ερωτήσεις μου'));
    expect(host?.querySelector('.an__kind6')).not.toBeNull();
  });
  it('«Βρες ερώτηση…» finds kept and ready questions', async () => {
    await show();
    const box = host?.querySelector('input[aria-label="Βρες ερώτηση"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, 'θαλαμο');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host?.querySelector('.an__kind6')).toBeNull();
    expect(row('ανά θάλαμο')).toBeDefined();
    expect(row('Πόσους στρατιώτες έχει κάθε θάλαμος;')).toBeDefined();
  });
  it('a new source in the first step drops the groups it does not have and says what went', async () => {
    const wire = await show();
    await kind('howLong');
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'room' }]);
    await press(byText('.an__opt', 'ΗΚΑΙ ανά μέρα'));
    expect(wire.asked[wire.asked.length - 1].q.source).toBe('hkai');
    expect(host?.querySelector('.an__step-body .an__note')?.textContent).toContain('Θάλαμος');
  });
  it('«Άλλαξε την ερώτηση» goes back to the steps with the same question', async () => {
    const wire = await show();
    await press(row('ανά βαθμό'));
    await press(byText('button', 'Άλλαξε την ερώτηση'));
    expect(host?.querySelector('.an__qs')?.textContent).toContain('ανά «Βαθμός»');
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'rank' }]);
  });
  it('«Επόμενο ›» and «‹ Πίσω» move between the steps; the last step says «Δες την απάντηση»; the first one goes back to the start page', async () => {
    await show();
    await whoSteps();
    await press(exact('Επόμενο ›'));
    expect(text()).toContain('2. Ποιες / Ποιοι');
    await press(exact('‹ Πίσω'));
    expect(text()).toContain('1. Τι μετράς');
    await press(exact('‹ Πίσω'));
    expect(host?.querySelector('.an__kind6')).not.toBeNull();
    await whoSteps();
    for (let i = 0; i < 4; i++) await press(exact('Επόμενο ›'));
    expect(text()).toContain('5. Πώς φαίνεται');
    expect(exact('Επόμενο ›')).toBeUndefined();
    await press(exact('Δες την απάντηση'));
    expect(host?.querySelector('.an__answer')).not.toBeNull();
  });
  it('a row that does not fit stays in the list, grey, with its reason written in the row', async () => {
    await show();
    await whoSteps();
    await press(byText('.an__step', 'Πώς να τις χωρίσω'));
    const office = byText('.an__opt', 'Ανά Λόχος / Ίλη');
    expect(office?.getAttribute('aria-disabled')).toBe('true');
    expect(office?.textContent).toContain('μόνο στην «Όλη η Μονάδα»');
    await press(office);
    expect(host?.querySelector('.an__opt.is-on')?.textContent).toContain('Καθόλου');
    await press(byText('.an__step', 'Πώς φαίνεται'));
    expect(byText('.an__opt', 'Γραμμές')?.textContent).toContain('ανά μέρα, εβδομάδα ή μήνα');
  });
  it('«+ Και μετά ανά…» picks a second split and the answer becomes two groups', async () => {
    const wire = await show();
    await kind('howOften');
    await press(byText('.an__step', 'Πώς να τις χωρίσω'));
    await press(byText('button', '+ Και μετά ανά…'));
    await press(byText('.an__opt', 'Ανά Θάλαμος'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'service' }, { field: 'room' }]);
    expect(text()).toContain('Δεύτερο χώρισμα');
  });
  it('«Αποθήκευση σε Excel» sends the sheet of the answer, in every scope', async () => {
    const sent: { title: string; sheets: { heads: string[]; rows: unknown[][] }[] }[] = [];
    await show();
    (window as unknown as { api: Record<string, unknown> }).api.exportAnalysis = async (title: string, sheets: never[]) => {
      sent.push({ title, sheets });
      return { ok: true, file: 'C:/x.xlsx', warnings: [] };
    };
    await press(row('ανά θάλαμο'));
    await press(exact('Αποθήκευση σε Excel'));
    expect(sent).toHaveLength(1);
    expect(sent[0].title).toBe('Στρατιώτες ανά θάλαμο');
    expect(sent[0].sheets[0].heads[0]).toBe('Θάλαμος');
    expect(sent[0].sheets[0].rows).toHaveLength(8);
  });
});
