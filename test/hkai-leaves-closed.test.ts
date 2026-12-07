// @vitest-environment jsdom
// ΗΚΑΙ: warning when the day's leaves are not on the back page (P-124): the condition, the check of the export,
// the notice of the ΗΚΑΙ screen with its two buttons and the note of the screen «Χάρτης…».
import { describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { AppState } from '../src/shared/domain';
import { hkaiLeavesClosed, hkaiResultWarnings, leavesClosedText } from '../src/core/hkai/hkaiText';
import { readFileSync } from 'fs';
import { preflight } from '../src/core/forms/preflight';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { BackNote } from '../src/renderer/features/cell-map/ui/BackForm';
import { HkLeavesNotice } from '../src/renderer/pages/hkai/ui/HkLeavesNotice';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-10';
const LEAVE = (id: string, pid: number, from = D, extra: object = {}) =>
  ({ id, pid, type: 'LEAVE', from, to: '2026-11-15', ...extra }) as AppState['statuses'][number];
const mk = (n: number, extra: Partial<AppState> = {}): AppState => {
  const s = fakeState(8);
  return { ...s, statuses: Array.from({ length: n }, (_, i) => LEAVE('l' + i, i + 1)), ...extra };
};
const text = (s: AppState) => preflight('hkai', s, D).filter((c) => c.text.includes('ΑΔΕΙΕΣ'));

describe('hkaiLeavesClosed', () => {
  it('κλειστός διακόπτης και άδειες που ξεκινούν σήμερα: τις μετρά', () => {
    expect(hkaiLeavesClosed(mk(3), D)).toBe(3);
  });
  it('ανοιχτός διακόπτης της μέρας: 0, ακόμα κι αν η προεπιλογή είναι κλειστή', () => {
    expect(hkaiLeavesClosed(mk(3, { hkaiManual: { [D]: { cells: {}, text: {}, lv: true } } }), D)).toBe(0);
  });
  it('ανοιχτή η προεπιλογή (Ενότητες): 0· κλειστός διακόπτης της μέρας: μετρά πάλι', () => {
    const s = mk(2);
    const on = { ...s, settings: { ...s.settings, hkai: { on: ['lv' as const] } } };
    expect(hkaiLeavesClosed(on, D)).toBe(0);
    expect(hkaiLeavesClosed({ ...on, hkaiManual: { [D]: { cells: {}, text: {}, lv: false } } }, D)).toBe(2);
  });
  it('άδεια που ξεκίνησε άλλη μέρα ή συνδέεται με αίτηση δεν μετρά', () => {
    const s = mk(0, { statuses: [LEAVE('a', 1, '2026-11-09'), LEAVE('b', 2, D, { req: 'r1' })] });
    expect(hkaiLeavesClosed(s, D)).toBe(0);
    expect(text(s)).toEqual([]);
  });
});

describe('προέλεγχος και αποτέλεσμα ΗΚΑΙ', () => {
  it('ο προέλεγχος δεν έχει πια τον έλεγχο των αδειών', () => {
    expect(text(mk(5))).toEqual([]);
  });
  it('το αποτέλεσμα έχει την πρόταση με πληθυντικό και ενικό', () => {
    expect(hkaiResultWarnings(mk(5), D)).toEqual([leavesClosedText(5)]);
    expect(leavesClosedText(5)).toBe(
      '5 άδειες ξεκινούν σήμερα, αλλά δεν γράφονται στις «ΑΔΕΙΕΣ» της πίσω σελίδας: ο διακόπτης «Άδειες στο 3. Άδειες» είναι κλειστός.',
    );
    expect(hkaiResultWarnings(mk(1), D)[0].startsWith('1 άδεια ξεκινά σήμερα')).toBe(true);
  });
  it('χωρίς άδειες ή με ανοιχτό διακόπτη δεν υπάρχει προειδοποίηση', () => {
    expect(hkaiResultWarnings(mk(0), D)).toEqual([]);
    expect(hkaiResultWarnings(mk(2, { hkaiManual: { [D]: { cells: {}, text: {}, lv: true } } }), D)).toEqual([]);
  });
  it('η εξαγωγή του ΗΚΑΙ καλεί τον βοηθό χωρίς να αλλάζει το r.warnings', () => {
    const src = readFileSync('src/main/features/exports/service.ts', 'utf8');
    expect(src).toContain("kind === 'hkai' ? hkaiResultWarnings(s, date)");
    expect(src).toContain('[...(r.warnings || []),');
  });
});

const store = (s: AppState, run = vi.fn(async (..._a: unknown[]) => true)) => ({ state: s, today: D, run }) as never;

describe('οθόνη ΗΚΑΙ: ειδοποίηση με δύο κουμπιά', () => {
  it('δείχνει την πρόταση και τα κουμπιά· τίποτα όταν δεν υπάρχουν άδειες', () => {
    const view = (s: AppState) =>
      renderToString(
        React.createElement(
          ToastProvider,
          null,
          React.createElement(
            StoreCtx.Provider,
            { value: store(s) },
            React.createElement(HkLeavesNotice, { date: D, onToggle: () => {} }),
          ),
        ),
      );
    const html = view(mk(5));
    expect(html).toContain('5 άδειες ξεκινούν σήμερα');
    expect(html).toContain('Γράψε τις σήμερα');
    expect(html).toContain('Γράφε τις πάντα');
    expect(view(mk(0))).not.toContain('Γράψε τις σήμερα');
  });
  it('τα κουμπιά τρέχουν setHkaiLv και setSettings (μία εντολή το καθένα)', async () => {
    const run = vi.fn(async (..._a: unknown[]) => true);
    const el = document.createElement('div');
    const root = createRoot(el);
    await act(async () => {
      root.render(
        React.createElement(
          ToastProvider,
          null,
          React.createElement(
            StoreCtx.Provider,
            { value: store(mk(2), run) },
            React.createElement(HkLeavesNotice, { date: D, onToggle: () => {} }),
          ),
        ),
      );
    });
    const btn = (t: string) => [...el.querySelectorAll('button')].find((b) => b.textContent === t)!;
    await act(async () => btn('Γράψε τις σήμερα').click());
    expect(run).toHaveBeenLastCalledWith({ t: 'setHkaiLv', date: D, on: true }, false);
    await act(async () => btn('Γράφε τις πάντα').click());
    const c = run.mock.calls.at(-1)![0] as { t: string; settings: { hkai: { on: string[] } } };
    expect(c.t).toBe('setSettings');
    expect(c.settings.hkai.on).toContain('lv');
    await act(async () => root.unmount());
  });
});

describe('Χάρτης…: σημείωση στην «Πίσω σελίδα»', () => {
  const slot = { t: 'back', ref: 'A5', item: 'leaves' } as unknown as MapSlot;
  const base = { all: [slot], props: [], waiting: [], skip: [], others: false, onAccept: () => {}, onSkip: () => {} };
  const view = (p: object) =>
    renderToString(React.createElement(ToastProvider, null, React.createElement(BackNote, { ...base, ...p })));
  it('με κελί για τις άδειες και κλειστή προεπιλογή δείχνει τη γραμμή και το κουμπί', () => {
    const html = view({ leavesOff: true, onLeavesAlways: () => {} });
    expect(html).toContain('Οι άδειες γράφονται μόνο όταν είναι ανοιχτός ο διακόπτης «Άδειες στο 3. Άδειες».');
    expect(html).toContain('Γράφε τις πάντα');
  });
  it('χωρίς το σήμα δεν δείχνει τίποτα', () => {
    expect(view({})).not.toContain('Γράφε τις πάντα');
  });
});
