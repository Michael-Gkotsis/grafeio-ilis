// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PF.1 (mockup A28 line «Αρχείο»): the archive of a hosted series is written BEFORE «Τέλος ΕΣΣΟ…» runs its ONE command.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { archiveLine, guestArchiveDir, guestArchiveName, guestMen, NO_ARCHIVE_LINE } from '../src/core/esso/guestArchive';
import { archiveMiss, endRun } from '../src/renderer/pages/settings/model/essoEndRun';
import { CentreCard } from '../src/renderer/pages/settings/ui/sections/CentreCard';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { readArchive, writeArchive } from '../src/main/esso';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01', to: '2027-02-05' };
const TODAY = '2027-02-01';
function mk(n: number): AppState {
  const s0 = fakeState(15);
  return { ...s0, people: s0.people.map((p) => ({ ...p, active: true, rank: 'ΣΤΡ', essos: p.id > 15 - n ? '2026 Δ΄' : '2026 Γ΄' })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G] } as never };
}

describe('PF.1: words and counts', () => {
  it('name, folder and the row of the check', () => {
    expect(guestArchiveName(G)).toBe('ΕΣΣΟ 2026 Δ΄ (φιλοξενία)');
    expect(guestArchiveDir(G, '2027-02-05')).toBe('ΕΣΣΟ 2026 Δ΄ (φιλοξενία) (έως 05-02-2027)');
    expect(archiveLine('E:\\ΑΡΧΕΙΟ ΕΣΣΟ\\', G, '2027-02-05')).toBe('Τα δεδομένα της ΕΣΣΟ 2026 Δ΄ πάνε στο αρχείο: E:\\ΑΡΧΕΙΟ ΕΣΣΟ\\ΕΣΣΟ 2026 Δ΄ (φιλοξενία) (έως 05-02-2027)');
    expect(archiveLine('/mnt/x', G, '2027-02-05')).toContain('/mnt/x/ΕΣΣΟ 2026');
    expect(NO_ARCHIVE_LINE).toBe('Χωρίς αρχείο: οι στρατιώτες μένουν στη βάση ως εκτός δύναμης.');
    expect(archiveMiss({ on: true, root: '' })).toBe('Λείπει: φάκελος για το αρχείο');
    expect(archiveMiss({ on: false, root: '' })).toBe(''); expect(archiveMiss({ on: true, root: 'E:\\' })).toBe('');
  });
  it('counts only the guest men of the series in the name', () => {
    const s = mk(5);
    expect(guestMen(s, guestArchiveName(G))).toBe(5);
    expect(guestMen(s, 'ΕΣΣΟ 2025 Α΄ (φιλοξενία)')).toBe(0);
  });
});

describe('PF.1: the order archive → command', () => {
  it('archive first, then the command; the folder is the answer', async () => {
    const log: string[] = [];
    const r = await endRun(G, { on: true, root: 'R' }, { archive: async (root, name) => { log.push('archive ' + root + ' ' + name); return { ok: true, dir: 'R/x' }; }, run: async () => { log.push('run'); return true; } });
    expect(log).toEqual(['archive R ΕΣΣΟ 2026 Δ΄ (φιλοξενία)', 'run']); expect(r).toEqual({ ok: true, dir: 'R/x' });
  });
  it('an archive error stops: the command never runs', async () => {
    let ran = false;
    const r = await endRun(G, { on: true, root: 'R' }, { archive: async () => ({ ok: false, error: 'Δεν γράφεται' }), run: async () => { ran = true; return true; } });
    expect(ran).toBe(false); expect(r).toEqual({ ok: false, error: 'Δεν γράφεται', ran: false });
  });
  it('«Χωρίς αρχείο» skips the archive call', async () => {
    let called = false;
    const r = await endRun(G, { on: false, root: 'R' }, { archive: async () => { called = true; return { ok: true, dir: '' }; }, run: async () => true });
    expect(called).toBe(false); expect(r).toEqual({ ok: true, dir: '' });
  });
  it('a refused command is not ok and says nothing (the store told why)', async () => {
    expect(await endRun(G, { on: false, root: '' }, { archive: async () => ({ ok: true, dir: '' }), run: async () => false })).toEqual({ ok: false, error: '', ran: false });
  });
});

describe('PF.1: the manifest', () => {
  it('writeArchive keeps `guest: true` and the name; an older reader still takes it', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pf1-'));
    const r = writeArchive({ root, day: '2027-02-05', db: new Uint8Array([1]), files: [], sources: {}, manifest: { app: 'grafeio-ilis', v: 1, name: guestArchiveName(G), at: '2027-02-05 14:00', version: 't', people: 4, outDirs: [], guest: true } });
    expect(path.basename(r.dir)).toBe(guestArchiveDir(G, '2027-02-05'));
    const a = readArchive(r.dir); expect(a.ok).toBe(true); if (a.ok) expect(a.manifest).toMatchObject({ guest: true, people: 4, name: 'ΕΣΣΟ 2026 Δ΄ (φιλοξενία)' });
    fs.rmSync(root, { recursive: true, force: true });
  });
});

describe('PF.1: the wizard', () => {
  let root: Root | null = null; let host: HTMLElement | null = null;
  beforeAll(() => { (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
  afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
  const btn = (t: string) => [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(t)) as HTMLButtonElement | undefined;
  const click = async (t: string) => { const b = btn(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click(); }); };
  async function toCheck(archive: (r: string, n: string) => Promise<any>) {
    const log: string[] = []; const cmds: Command[] = [];
    (window as any).api = { essoInfo: async () => ({ archiveRoot: 'E:\\ΑΡΧΕΙΟ ΕΣΣΟ' }), essoDir: async () => null, essoEndArchive: async (r: string, n: string) => { log.push('archive'); return archive(r, n); } };
    const state = mk(5);
    const store: any = { state, today: TODAY, tomorrow: '2027-02-02', run: async (c: Command) => { log.push('run'); cmds.push(c); return state; }, lastText: () => 'Τέλος', refresh: async () => {}, undoMark: () => ({ label: 'Αναίρεση', fn() {} }), boot: {}, audit: [] };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(StatefulNav, null, React.createElement(CentreCard))))); });
    await click('Τέλος ΕΣΣΟ…'); await click('Συνέχεια'); await click('Συνέχεια');
    return { log, cmds };
  }
  const ack = async () => { await act(async () => { (document.body.querySelector('label.essoend__ack input') as HTMLInputElement).click(); }); };
  it('the row «Αρχείο» shows the folder; the press archives first, then runs the command', async () => {
    const { log, cmds } = await toCheck(async (r, n) => ({ ok: true, dir: r + '\\' + n }));
    expect(document.body.textContent).toContain('Τα δεδομένα της ΕΣΣΟ 2026 Δ΄ πάνε στο αρχείο: E:\\ΑΡΧΕΙΟ ΕΣΣΟ\\ΕΣΣΟ 2026 Δ΄ (φιλοξενία) (έως 01-02-2027)');
    await ack(); await click('Τέλος ΕΣΣΟ στις 05/02');
    expect(log).toEqual(['archive', 'run']); expect(cmds).toHaveLength(1);
  });
  it('an archive error shows in Greek and nothing else changes', async () => {
    const { log, cmds } = await toCheck(async () => ({ ok: false, error: 'Το USB δεν είναι στη θέση του' }));
    await ack(); await click('Τέλος ΕΣΣΟ στις 05/02');
    expect(document.body.textContent).toContain('Το USB δεν είναι στη θέση του'); expect(log).toEqual(['archive']); expect(cmds).toHaveLength(0);
  });
  it('«Χωρίς αρχείο» says so and skips the archive', async () => {
    const { log, cmds } = await toCheck(async () => ({ ok: true, dir: 'x' }));
    await click('Χωρίς αρχείο'); expect(document.body.textContent).toContain(NO_ARCHIVE_LINE);
    await ack(); await click('Τέλος ΕΣΣΟ στις 05/02'); expect(log).toEqual(['run']); expect(cmds).toHaveLength(1);
  });
});
