// Office levels PR 1.4: the office switch, the guard in front of `window.api` and the read-only store of a child office.
//
// Purpose: pins what a child scope shows (`scopeHide` through `isShown`), the decision of the guard for every method of
//   the api (the table is complete and a blocked call never reaches main), the store that only shows the sentence, the
//   words of the banner and the rows of the switch (none for a company with no children).
// Does NOT: lay anything out; the screens in an Electron window are covered by `bench:screens` and the PR check.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { OrgFile } from '../src/core/org';
import { INVOKE, EVENTS } from '../src/shared/ipc/contract';
import { emptyState } from '../src/shared/domain';
import { guardApi } from '../src/shared/ipc/guard';
import { ScopeSwitch, scopeSections } from '../src/renderer/app/ScopeSwitch';
import {
  GUARD,
  READ_ONLY,
  OWN_PAGES,
  SCOPE_SCREENS,
  accusative,
  freshWord,
  guardAnswer,
  missingText,
  officeLine,
  scopeHide,
  switchLabel,
} from '../src/renderer/app/scopeModel';
import { childDone, childTasks } from '../src/renderer/pages/today/model/readOnly';
import { ScopeCtx, Writable, type ScopeValue } from '../src/renderer/shared/model';
import { readOnlyStore } from '../src/renderer/app/scopeStore';
import { SCREEN_TABLE, isShown } from '../src/renderer/shared/lib/shown';
import { OrgCtx, StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { mockMirror } from '../src/renderer/shared/api/orgMock';

const org: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα Δοκιμής' },
  children: [
    { id: 'c1', level: 'company', name: '1ος Λόχος', last: { at: '2026-12-09T09:05:00', file: 'a.gil' } },
    { id: 'c2', level: 'company', name: '2ος Λόχος', last: { at: '2026-12-05T10:00:00', file: 'b.gil' } },
    { id: 'c3', level: 'company', name: '3ος Λόχος' },
  ],
  remindDays: 1,
};

describe('what a child office shows', () => {
  it('shows the screens that read the state and the pages of the own office, also against the closed-function rules', () => {
    const st = { hide: scopeHide() };
    const shown = SCREEN_TABLE.map((s) => s[0]).filter((v) => isShown(st, v));
    const own = OWN_PAGES.filter((v) => SCREEN_TABLE.some((s) => s[0] === v));
    expect(shown.sort()).toEqual([...SCOPE_SCREENS, ...own].sort());
    expect(isShown(st, 'templates')).toBe(true); // Ρυθμίσεις: the own office's, in every scope
    expect(isShown(st, 'weapons')).toBe(true); // step 5 of the totals (Michael 29/12)
  });
  it('does not change what the own office hides', () => {
    expect(isShown({ hide: [] }, 'templates')).toBe(true);
    expect(isShown({ hide: ['@2', '!people'] }, 'people')).toBe(false); // only the switch uses the «!» ids
  });
});

describe('the guard', () => {
  it('decides every method of the api (INVOKE and EVENTS) and nothing else', () => {
    expect(Object.keys(GUARD).sort()).toEqual([...Object.keys(INVOKE), ...Object.keys(EVENTS), 'guard'].sort());
  });
  it('lets only the harmless calls through', () => {
    const pass = Object.entries(GUARD)
      .filter(([, k]) => k === 'pass')
      .map(([n]) => n);
    expect(pass.sort()).toEqual(
      [
        'guard',
        'sync', // the own office's housekeeping: merged into the own store only, never into the copy
        'dayCheck', // the day's jobs of the own office, also when the person stays on a total
        'orgOrder', // L3.5a: tried on the copy, kept in the OWN database
        'onBusy',
        'exportUnitSum',
        'exportRosterEach',
        'tableRun', // the new «Αναλύσεις»: only reads
        'tableWho',
        'viewCmd', // the OWN saved views; main takes only the four view commands
        'exportAnalysis',
        'onUpdate',
        'orgClashes',
        'orgMerged',
        'orgMirror',
        'orgPool',
        'orgRead',
        'orgRows',
        'roomExport',
        'roomPreview',
        'updAuto',
        'updCancel',
        'updCheck',
        'updFile',
        'updInfo',
        'updOpenReleases',
        'updRestart',
        'updRollback',
        'updSeen',
        'updSkip',
        'updStart',
      ].sort(),
    );
  });
  it('answers in the shape each blocked call returns', () => {
    expect(guardAnswer('fail')).toEqual({ ok: false, error: READ_ONLY });
    expect([guardAnswer('list'), guardAnswer('record'), guardAnswer('null'), guardAnswer('void')]).toEqual([
      [],
      {},
      null,
      undefined,
    ]);
    expect(guardAnswer('sources')).toEqual({ sources: [], forms: [] });
  });
  it('blocks a call before main while on, keeps an allowed one, and works again when off', async () => {
    const real = { run: vi.fn(), exportFile: vi.fn(), orgMirror: vi.fn(), onSources: vi.fn(), newChannel: vi.fn() };
    let on = true;
    const a = guardApi(real as never, () => on) as Record<string, (...x: unknown[]) => unknown>;
    expect(await a.run({ t: 'x' })).toEqual({ ok: false, error: READ_ONLY });
    expect(await a.exportFile('x', '2026-12-09')).toEqual({ ok: false, error: READ_ONLY });
    expect(await a.newChannel()).toEqual({ ok: false, error: READ_ONLY }); // unknown = blocked (allow-list)
    expect(typeof a.onSources(() => {})).toBe('function');
    await a.orgMirror('c1');
    expect([real.run, real.exportFile, real.newChannel, real.onSources].map((f) => f.mock.calls.length)).toEqual([
      0, 0, 0, 0,
    ]);
    expect(real.orgMirror).toHaveBeenCalledWith('c1');
    on = false;
    await a.run({ t: 'x' });
    expect(real.run).toHaveBeenCalledTimes(1);
  });
});

describe('the store of a child office', () => {
  const base = {
    state: emptyState(),
    audit: [],
    boot: { state: emptyState(), audit: [], lastUsb: null, restoredFrom: { name: 'x' }, version: '1' },
    today: '2026-12-09',
    tomorrow: '2026-12-10',
  } as unknown as StoreValue;
  it('shows the copy and the sentence, and a change never reaches main', async () => {
    const copy = { ...emptyState(), people: [{ id: 7 }] } as never;
    const say = vi.fn();
    const mainRun = vi.fn();
    const s = readOnlyStore(base, copy, say);
    expect(s.state.people).toHaveLength(1);
    expect(s.audit).toEqual([]);
    expect(s.boot.lastUsb).toBe('2026-12-09');
    expect(s.boot.restoredFrom).toBeUndefined();
    expect(isShown(s.state.settings, 'weapons')).toBe(true);
    expect(await s.run({ t: 'x' } as never)).toBeNull();
    await s.undo();
    expect(say).toHaveBeenCalledTimes(2);
    expect(mainRun).not.toHaveBeenCalled();
  });
});

describe('the words and the switch', () => {
  it('has a line about an office only when its numbers are late or orders wait', () => {
    expect(accusative('2ος Λόχος')).toBe('2ο Λόχο');
    // no line while the numbers are on time and nothing waits
    expect(officeLine(org.children[1], 0, '2026-12-05', 1)).toBeNull();
    expect(officeLine(org.children[1], 0, '2026-12-09', 1)).toEqual({
      tone: 'warn',
      title: 'Τα στοιχεία αυτού του γραφείου είναι της 05/12.',
    });
    expect(officeLine(org.children[1], 2, '2026-12-05', 1)).toEqual({ tone: 'info', title: '2 εντολές περιμένουν' });
    expect(missingText(org.children[2])).toBe('Δεν έχει έρθει ακόμα πακέτο από τον 3ο Λόχο.');
  });
  it('shows ✓ on time and ⚠ late, and the label of the button', () => {
    expect(freshWord(org.children[0], '2026-12-09', 1)).toBe('✓ 09/12');
    expect(freshWord(org.children[1], '2026-12-09', 1)).toBe('⚠ 05/12');
    expect(freshWord(org.children[2], '2026-12-09', 1)).toBe('Δεν έχει στείλει');
    expect(switchLabel(org, null)).toBe('Η Μονάδα μόνη της');
    expect(switchLabel(org, org.children[0])).toBe('1ος Λόχος');
  });
  it('lists «Όλη η Μονάδα» first, then the own office, then each child, and picks through setScope', () => {
    const pick = vi.fn();
    const [sec] = scopeSections(org, 'c1', '2026-12-09', pick);
    expect(sec.rows.map((r) => r.label)).toEqual([
      'Όλη η Μονάδα',
      'Μονάδα Δοκιμής (εδώ)',
      '1ος Λόχος',
      '2ος Λόχος',
      '3ος Λόχος',
    ]);
    sec.rows[3].onClick();
    sec.rows[1].onClick();
    sec.rows[0].onClick();
    expect(pick.mock.calls).toEqual([['c2'], [null], ['all']]);
  });
  it('draws a button only for an office that has offices below it', () => {
    const draw = (o: OrgFile | null) =>
      renderToStaticMarkup(
        createElement(
          StoreCtx.Provider,
          { value: { today: '2026-12-09' } as StoreValue },
          createElement(
            OrgCtx.Provider,
            { value: { org: o, setOrg() {}, sentAt: undefined, reload: async () => {} } },
            createElement(ScopeSwitch),
          ),
        ),
      );
    expect(draw(org)).toContain('Η Μονάδα μόνη της');
    expect(draw({ ...org, children: [] })).toBe('');
    expect(draw(null)).toBe('');
  });
});

describe('the fake copies of the browser mode', () => {
  it('are different offices with other names and counts', () => {
    const st = {
      ...emptyState(),
      people: Array.from({ length: 120 }, (_, i) => ({ id: i + 1, last: 'Χ' + i, first: 'Ψ', asm: '1' })),
    } as never as ReturnType<typeof emptyState>;
    const [a, b] = ['fake-co-1', 'fake-co-3'].map((id) => mockMirror(st, id));
    expect(a.ok && b.ok && [a.state.people.length, b.state.people.length]).toEqual([40, 50]);
    expect(a.ok && a.state.people[0].last).toBe('Χ0-Α');
    expect(mockMirror(st, 'nope').ok).toBe(false);
  });
});

describe('a read-only office on «Σήμερα» and on the screens', () => {
  const jobs = ['empty', 'req', 'notes', 'usb', 'maintV', 'maintA', 'cduty', 'orgSend', 'broken'].map((key) => ({
    key,
  }));
  it('keeps only the jobs that describe the company, never the ones about this PC', () => {
    expect(childTasks(true, jobs).map((j) => j.key)).toEqual(['empty', 'req', 'cduty']);
    expect(childTasks(false, jobs)).toHaveLength(jobs.length);
  });
  it('drops the «Έγινε» lines about this PC', () => {
    const done = ['frouraDone', 'usbDone', 'other'].map((key) => ({ key }));
    expect(childDone(true, done).map((d) => d.key)).toEqual(['other']);
    expect(childDone(false, done)).toHaveLength(3);
  });
  it('<Writable> draws its children only for the own office', () => {
    const scope = (office: ScopeValue['office']) =>
      renderToStaticMarkup(
        createElement(
          ScopeCtx.Provider,
          { value: { office, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} } },
          createElement(Writable, null, createElement('button', null, 'Δήλωσε κατάσταση')),
        ),
      );
    expect(scope(null)).toContain('Δήλωσε κατάσταση');
    expect(scope(org.children[0])).toBe('');
  });
});
