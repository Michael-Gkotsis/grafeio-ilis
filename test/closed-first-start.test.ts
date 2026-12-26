// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// «Πρώτο άνοιγμα» with closed functions (@decision Michael 23/12): the step «Δουλειά», the steps that come after it,
// no word of a closed function on any step, and `firstSetup` with `hide` (one undo). Fake data only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/core/model/state';
import type { OrgFile } from '../src/core/org';
import { FirstStartDialog, firstStartRow } from '../src/renderer/features/first-start';
import { draftOf, stepsOf } from '../src/renderer/features/first-start/model/draft';
import { setupCommand } from '../src/renderer/features/first-start/model/plan';
import { nextLinks } from '../src/renderer/features/first-start/model/next';
import { fnsNext, setupHide, type Fn, type Setup } from '../src/renderer/shared/lib/functions';
import { NavCtx, StoreCtx, OrgCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';
import { leaksOf, type ClosedWord } from './support/leak';
import { Store } from '../src/main/db';
import { setStore, store as liveStore } from '../src/main/app/state';
import { WASM } from './support/desk-sync-world';

vi.mock('electron', () => ({
  ipcMain: { handle: () => {} },
  app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } });
});
const unmount = () => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; };
afterEach(unmount);

const org: OrgFile = { self: { id: 'a', level: 'company', name: '' }, children: [], remindDays: 3 };
const withHide = (hide: string[]): AppState => { const s = fakeState(); return { ...s, settings: { ...s.settings, hide } }; };
const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };

async function show(state: AppState) {
  const runs: Command[] = [];
  Object.assign(window, { api: { orgSet: async () => ({ ok: true, org }), orgOpenInvite: async () => null } });
  const store = { state, today: '2026-12-15', tomorrow: '2026-12-16', run: async (c: Command) => { runs.push(c); return state; }, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
  const nav = { view: 'home', params: {}, go() {}, set() {}, guard: (f: () => void) => f(), setDirty() {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const orgValue = { org, setOrg() {}, sentAt: undefined, reload: async () => {} };
  await act(async () => {
    root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store as never }, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(OrgCtx.Provider, { value: orgValue }, React.createElement(FirstStartDialog, { onClose() {}, bring: null }))))));
  });
  return { runs };
}

/** The tier «Διμοιρία / Ουλαμός» is a level of office, not a platoon of soldiers. */
const lines = (found: string[]) => found.filter((x) => x !== 'Διμοιρία / Ουλαμός');

/** The HTML of every step after «Δουλειά», and of the last page «Τι θέλεις να κάνεις μετά;». */
async function walk(state: AppState): Promise<string> {
  await show(state);
  const pages: string[] = [];
  for (let i = 0; i < 9 && btn('Επόμενο'); i++) {
    await click('Επόμενο');
    pages.push(document.body.innerHTML);
    // step «Μονάδα»: a fresh office chooses its kind before it goes on; the box of the choice is read too
    if (btn('Επόμενο')?.disabled && btn('Ίλη')) {
      await click('Ίλη');
      pages.push(document.body.innerHTML);
    }
  }
  await click('Τέλος');
  pages.push(document.body.innerHTML);
  unmount();
  return pages.join('\n');
}

const SETUP_CLOSED: [Setup['id'], ClosedWord[]][] = [
  ['all', []],
  ['cadre', ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['people', ['cadre']],
  ['guard', ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['weapons', ['cadre', 'guard', 'hkai', 'outs', 'records', 'hd']],
];
const ONE: [Fn, ClosedWord][] = [['guard', 'guard'], ['outs', 'outs'], ['weapons', 'weapons'], ['hkai', 'hkai'], ['cadre', 'cadre'], ['people', 'people']];
const ids = (s: AppState) => stepsOf(draftOf(s.settings, 'company')).map((x) => x.id);

describe('τα βήματα ακολουθούν τη δουλειά', () => {
  it('όλα ανοιχτά: 8 βήματα· μόνο στελέχη: χωρίς «Λειτουργία» και «Θάλαμοι»', () => {
    expect(ids(withHide([]))).toEqual(['job', 'mode', 'office', 'kind', 'name', 'heads', 'rooms', 'check']);
    expect(ids(withHide(setupHide('cadre')))).toEqual(['job', 'office', 'kind', 'name', 'heads', 'check']);
    expect(ids(withHide(setupHide('weapons')))).toContain('rooms');
  });
  it('η γραμμή του «Αρχή» μετρά τα ίδια βήματα', () => {
    expect(firstStartRow({ hide: [] })).toContain('Οι 8 ερωτήσεις του πρώτου ανοίγματος: δουλειά, λειτουργία,');
    expect(firstStartRow({ hide: setupHide('cadre') })).toBe('Οι 6 ερωτήσεις του πρώτου ανοίγματος: δουλειά, γραφείο, μονάδα, όνομα, επικεφαλίδες. Ξεκινά από τις τωρινές τιμές.');
  });
  it('το τέλος προτείνει μόνο ανοιχτά μέρη, με πρώτα τα στελέχη στη δουλειά «Στελέχη»', () => {
    const d = draftOf(withHide(setupHide('cadre')).settings, 'company');
    expect(nextLinks(d).map((x) => x.key)).toEqual(['cadre']);
    expect(nextLinks(draftOf(withHide(setupHide('weapons')).settings, 'company')).map((x) => x.key)).toEqual(['roster', 'esso']);
  });
});

describe('κανένα βήμα δεν λέει κλειστή λειτουργία', () => {
  it.each(SETUP_CLOSED)('δουλειά %s', async (job, closed) => {
    const s = withHide(setupHide(job));
    expect(lines(leaksOf(await walk(s), s, closed))).toEqual([]);
  });
  it.each(ONE)('κλειστό μόνο %s', async (fn, word) => {
    const s = withHide(fnsNext({ hide: [] }, [fn], true));
    // with only «Στρατιώτες» closed the rooms stay: the duties, the exits and the weapons use them
    const found = lines(leaksOf(await walk(s), s, [word]));
    expect(fn === 'people' ? found.filter((x) => !/θάλαμ|ουλαμ/i.test(x)) : found).toEqual([]);
  });
  it('κλειστές μόνο οι άδειες', async () => {
    const s = withHide(fnsNext({ hide: [] }, ['records.leave'], true));
    expect((await walk(s)).includes('Άδει')).toBe(false);
  });
});

describe('«Τέλος»: τι γράφεται', () => {
  const draft = (hide: string[]) => draftOf(withHide(hide).settings, 'company');
  it('καμία αλλαγή στη δουλειά: καμία λέξη για τις λειτουργίες', () => {
    expect(setupCommand(draft([]), '2026-12-15').hide).toBeUndefined();
    expect(setupCommand(draft(setupHide('guard')), '2026-12-15').hide).toBeUndefined();
    const mix = draft(fnsNext({ hide: [] }, ['outs'], true));
    expect(mix.job).toBeNull();
    expect(setupCommand(mix, '2026-12-15').hide).toBeUndefined();
  });
  it('μόνο στελέχη: `hide` γράφεται, θάλαμοι όχι', () => {
    const cmd = setupCommand({ ...draft([]), job: 'cadre' }, '2026-12-15');
    expect(cmd.hide).toEqual(setupHide('cadre'));
    expect(cmd.rooms).toBeUndefined();
  });
  it('μία αναίρεση δίνει πίσω την παλιά λίστα (πραγματική βάση)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-fs-'));
    const st = new Store(dir, WASM);
    await st.open();
    const old = fnsNext({ hide: [] }, ['outs'], true);
    st.commit({ ...fakeState(), settings: { ...st.state.settings, hide: old } });
    setStore(st);
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
    const { runCmd } = await import('../src/main/features/commands/service');
    const cmd = setupCommand({ ...draftOf(st.state.settings, 'company'), job: 'weapons' }, '2026-12-15');
    expect(runCmd(cmd)).toMatchObject({ ok: true });
    expect(liveStore.state.settings.hide).toEqual(setupHide('weapons'));
    liveStore.revert(liveStore.lastUndoable()!.patch);
    expect(liveStore.state.settings.hide).toEqual(old);
    liveStore.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
