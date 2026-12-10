// Office levels PR 1.6: the own office name, package file names that never overwrite, and the toast after a take.
//
// Purpose: pins `nameProblem`, `patchOrg` (trimmed, refuses empty or over 60, file untouched), the guards of main
//   (`makeInvite`, `writePack` refuse an empty own name with NAME_FIRST), `freeName` / `packName`, `takeResult`, and the
//   screens: a plain company sees nothing new in the card, a unit sees the field and it saves through `orgSet`,
//   «Φτιάξε πρόσκληση…» and «Στείλε…» ask the own name first. Fake names only.
// Does NOT: open a window; the ipc `send` guard needs Electron (it is the same one-line check as in `writePack`).
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createElement, type ReactElement } from 'react';
import { MAX_NAME, NAME_FIRST, nameProblem, type OrgFile } from '../src/core/org';
import { loadOrg, patchOrg, saveOrg } from '../src/main/features/org/orgDisk';
import { makeInvite, openInvite } from '../src/main/features/org/invite';
import { PACK_EXT, freeName, packName } from '../src/main/features/org/names';
import { packFilesIn, writePack } from '../src/main/features/org/service';
import { SendDialog } from '../src/renderer/features/org-send';
import { takeResult } from '../src/renderer/pages/exchange';
import { needsName } from '../src/renderer/pages/settings/model/levelView';
import { TemplatesScreen } from '../src/renderer/screens/settings';
import { OfficeLevelCard } from '../src/renderer/pages/settings/ui/sections/OfficeLevelCard';
import { OrgCtx } from '../src/renderer/shared/model';
import type { Api } from '../src/shared/api';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { flat } from './support/html';
import { settle, startSession, type Session } from './support/probe';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-name-'));
const env = { schema: 1, appVersion: 't' };
const db = Buffer.from('db');
const plain: OrgFile = { self: { id: 'c', level: 'company', name: '' }, children: [], remindDays: 1 };
const unitNoName: OrgFile = { ...plain, self: { id: 'u', level: 'unit', name: '' } };
const above = { id: 'b', level: 'brigade' as const, name: '1η Ταξιαρχία' };

describe('nameProblem', () => {
  it('refuses empty, only spaces and over 60 characters; trims before it counts', () => {
    expect(nameProblem('')).not.toBeNull();
    expect(nameProblem('   ')).not.toBeNull();
    expect(nameProblem('α'.repeat(MAX_NAME))).toBeNull();
    expect(nameProblem('α'.repeat(MAX_NAME + 1))).not.toBeNull();
    expect(nameProblem(' ' + 'α'.repeat(MAX_NAME) + ' ')).toBeNull();
    expect(nameProblem('1ο Τάγμα')).toBeNull();
  });
});

describe('patchOrg and the name', () => {
  it('saves the trimmed name', () => {
    const r = patchOrg(plain, { name: '  1ο Τάγμα  ' });
    expect(r.ok && r.org.self.name).toBe('1ο Τάγμα');
  });
  it('refuses a bad name and the file org.json stays byte for byte as it was', () => {
    const dir = tmp();
    saveOrg(dir, { ...plain, self: { ...plain.self, name: 'Παλιό' } });
    const file = path.join(dir, 'org.json');
    const before = fs.readFileSync(file);
    const org = loadOrg(dir);
    for (const name of ['', '   ', 'α'.repeat(MAX_NAME + 1)]) {
      const r = patchOrg(org, { name });
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.error).toBe(nameProblem(name));
    }
    expect(org.self.name).toBe('Παλιό');
    expect(fs.readFileSync(file).equals(before)).toBe(true);
  });
});

describe('main refuses an empty own name', () => {
  it('makeInvite', () => {
    const r = makeInvite(unitNoName, '1ος Λόχος', 'company');
    expect(r).toEqual({ ok: false, error: NAME_FIRST });
    expect(makeInvite({ ...unitNoName, self: { ...unitNoName.self, name: 'Μονάδα' } }, '1ος Λόχος', 'company').ok).toBe(
      true,
    );
  });
  it('makeInvite: the name of the new office is at most 60 characters, as the own name', () => {
    const named = { ...unitNoName, self: { ...unitNoName.self, name: 'Μονάδα' } };
    const long = makeInvite(named, 'α'.repeat(MAX_NAME + 1), 'company');
    expect(long).toEqual({ ok: false, error: nameProblem('α'.repeat(MAX_NAME + 1)) });
    expect(makeInvite(named, 'α'.repeat(MAX_NAME), 'company').ok).toBe(true);
  });
  it('openInvite: a name over 60 characters (old or hand-made file) is cut to 60', () => {
    const named = { ...unitNoName, self: { ...unitNoName.self, name: 'Μονάδα' } };
    const made = makeInvite(named, 'β'.repeat(MAX_NAME), 'company');
    if (!made.ok) throw new Error(made.error);
    const invite = { ...made.invite, to: { ...made.invite.to, name: 'β'.repeat(MAX_NAME + 20) } };
    const r = openInvite(plain, JSON.stringify(invite));
    expect(r.ok && r.org.self.name).toBe('β'.repeat(MAX_NAME));
  });
  it('writePack: no file is written', () => {
    const out = tmp();
    const org: OrgFile = { ...plain, parent: above };
    expect(writePack(out, org, db, '2026-12-09T14:05:00', env)).toEqual({ ok: false, error: NAME_FIRST });
    expect(fs.readdirSync(out)).toEqual([]);
  });
});

describe('package file names never overwrite', () => {
  const org: OrgFile = { ...plain, self: { ...plain.self, name: '1ος Λόχος' }, parent: above };
  it('packName has the seconds; freeName adds (2) then (3) before .gil', () => {
    expect(packName('Α', 'Β', '2026-12-09T14:05:07')).toBe('Α προς Β 09-12-2026 140507.gil');
    const taken = new Set(['Α.gil', 'Α (2).gil']);
    expect(freeName('Β.gil', (n) => taken.has(n))).toBe('Β.gil');
    expect(freeName('Α.gil', (n) => taken.has(n))).toBe('Α (3).gil');
    expect(freeName('Α.gil', (n) => n === 'Α.gil')).toBe('Α (2).gil');
  });
  it('freeName stops after 999 tries instead of looping for ever', () => {
    expect(() => freeName('Α.gil', () => true)).toThrow();
    expect(freeName('Α.gil', (n) => n !== 'Α (999).gil')).toBe('Α (999).gil');
  });
  it('the same time twice in one folder = two files, the first one unchanged, both .gil and found by packFilesIn', () => {
    const out = tmp();
    const at = '2026-12-09T14:05:00';
    const a = writePack(out, org, Buffer.from('one'), at, env);
    if (!a.ok) throw new Error(a.error);
    const first = fs.readFileSync(a.file);
    const b = writePack(out, org, Buffer.from('two'), at, env);
    if (!b.ok) throw new Error(b.error);
    const c = writePack(out, org, Buffer.from('three'), at, env);
    if (!c.ok) throw new Error(c.error);
    expect([a.file, b.file, c.file].map((f) => path.basename(f))).toEqual([
      '1ος Λόχος προς 1η Ταξιαρχία 09-12-2026 140500.gil',
      '1ος Λόχος προς 1η Ταξιαρχία 09-12-2026 140500 (2).gil',
      '1ος Λόχος προς 1η Ταξιαρχία 09-12-2026 140500 (3).gil',
    ]);
    expect(fs.readFileSync(a.file).equals(first)).toBe(true);
    expect(fs.readFileSync(b.file).equals(first)).toBe(false);
    expect(fs.readdirSync(out).every((f) => f.endsWith(PACK_EXT))).toBe(true);
    expect(packFilesIn(out)).toHaveLength(3);
  });
});

describe('the toast after a take', () => {
  const line = (status: 'new' | 'old' | 'refused', text: string) => ({ file: text + '.gil', status, text });
  it('all new = ok, the texts are the message and there is no ⚠ item', () => {
    const r = takeResult([line('new', 'Α'), line('new', 'Β')]);
    expect(r).toEqual({ tone: 'ok', title: '2 πακέτα', text: 'Α Β', items: [] });
  });
  it('new and old = ok, the new text and one ⚠ item', () => {
    const r = takeResult([line('new', 'Α'), line('old', 'Β')]);
    expect([r.tone, r.title, r.text, r.items]).toEqual(['ok', '2 πακέτα', 'Α', ['Β']]);
  });
  it('any refused = bad; only old = warn; one line has the title «Πακέτο»', () => {
    expect(takeResult([line('new', 'Α'), line('refused', 'Β')]).tone).toBe('bad');
    expect(takeResult([line('old', 'Α')])).toEqual({ tone: 'warn', title: 'Πακέτο', text: undefined, items: ['Α'] });
  });
});

describe('who needs the name field', () => {
  it('a unit, a brigade, or a company with an office above; not a plain company', () => {
    expect(needsName(plain)).toBe(false);
    expect(needsName({ ...plain, parent: above })).toBe(true);
    expect(needsName(unitNoName)).toBe(true);
    expect(needsName({ ...plain, self: { ...plain.self, level: 'brigade' } })).toBe(true);
  });
});

// ---- screens -------------------------------------------------------------------------------------------------------
let bw: BehaviourWorld;
let session: Session | null = null;
let current: OrgFile;
const calls: string[] = [];
const orgSet = vi.fn(async (p: Parameters<Api['orgSet']>[0]) => {
  calls.push('orgSet:' + JSON.stringify(p));
  current = { ...current, self: { ...current.self, name: (p.name ?? current.self.name).trim() } };
  return { ok: true as const, org: current };
});
const orgInvite = vi.fn(async (name: string, level: string) => {
  calls.push('orgInvite:' + name + ':' + level);
  return null;
});

beforeAll(async () => {
  bw = await loadWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
  calls.length = 0;
  orgSet.mockClear();
  orgInvite.mockClear();
});

/** Renders `element` with the org context; `setOrg` of the context keeps the new file for the next render. */
const open = (org: OrgFile, element: () => ReactElement): Session => {
  current = org;
  (globalThis as unknown as { api: unknown }).api = { orgSet, orgInvite };
  const value = () => ({
    org: current,
    setOrg: (o: OrgFile) => {
      current = o;
    },
    sentAt: undefined,
    reload: async () => {},
  });
  session = startSession(() =>
    H.renderIn(bw.world, 'templates', { tab: 'unit' }, createElement(OrgCtx.Provider, { value: value() }, element())),
  );
  session.render();
  session.flushEffects();
  return session;
};
const card = () => createElement(OfficeLevelCard);
const field = (s: Session, id: string) => {
  const hit = s.elements().find((e) => e.props.id === id);
  if (!hit) throw new Error('no field #' + id);
  return hit.props as { onChange: (e: unknown) => void; onBlur: (e: unknown) => void; onKeyDown: (e: unknown) => void };
};
const typeIn = (s: Session, id: string, value: string) => field(s, id).onChange({ target: { value } });
const draw = (s: Session) => {
  s.render();
  s.flushEffects();
  return flat(s.render());
};

describe('the card «Επίπεδο γραφείου»', () => {
  it('a plain company sees no name field and no hint', () => {
    const html = flat(open(plain, card).render());
    expect(html).toContain('Επίπεδο γραφείου');
    expect(html).not.toContain('ol-self-name');
    expect(html).not.toContain('Όνομα του γραφείου σου');
    expect(html).not.toContain(NAME_FIRST);
  });
  it('a plain company renders the card as on main (snapshot made with the card of main)', async () => {
    const s = open(plain, () => createElement(TemplatesScreen as never));
    await expect(s.render()).toMatchFileSnapshot(H.snapPath('tab', 'settings--unit-plain-company'));
  });
  it('a unit sees the field; a company with an office above too', () => {
    expect(flat(open(unitNoName, card).render())).toContain('id="ol-self-name"');
    session?.stop();
    expect(flat(open({ ...plain, parent: above }, card).render())).toContain('id="ol-self-name"');
  });
  it('the field saves through orgSet on blur (trimmed by main) and a same name saves nothing', async () => {
    const s = open(unitNoName, card);
    typeIn(s, 'ol-self-name', ' 1ο Τάγμα ');
    draw(s);
    field(s, 'ol-self-name').onBlur({ target: { value: ' 1ο Τάγμα ' } });
    await settle();
    expect(orgSet).toHaveBeenCalledWith({ name: ' 1ο Τάγμα ' });
    expect(current.self.name).toBe('1ο Τάγμα');
    draw(s);
    field(s, 'ol-self-name').onBlur({ target: { value: '1ο Τάγμα' } });
    await settle();
    expect(orgSet).toHaveBeenCalledTimes(1);
  });
  it('the field keeps the typed text while orgSet is pending and when it refuses the name', async () => {
    const error = nameProblem('α'.repeat(MAX_NAME + 1)) ?? '';
    orgSet.mockResolvedValueOnce({ ok: false, error } as never);
    const s = open(unitNoName, card);
    typeIn(s, 'ol-self-name', 'α'.repeat(MAX_NAME + 1));
    draw(s);
    field(s, 'ol-self-name').onBlur({ target: { value: 'α'.repeat(MAX_NAME + 1) } });
    expect(draw(s)).toContain('α'.repeat(MAX_NAME + 1));
    await settle();
    expect(draw(s)).toContain('α'.repeat(MAX_NAME + 1));
  });
  it('«Φτιάξε πρόσκληση…» with a name goes straight to the company name', () => {
    const s = open({ ...unitNoName, self: { ...unitNoName.self, name: 'Μονάδα' } }, card);
    s.press('Φτιάξε πρόσκληση…');
    const html = draw(s);
    expect(html).toContain('id="ol-name"');
    expect(html).not.toContain('id="ol-own-name"');
  });
  it('«Φτιάξε πρόσκληση…» with an empty name asks the own name first, then the company name, in one flow', async () => {
    const s = open(unitNoName, card);
    s.press('Φτιάξε πρόσκληση…');
    let html = draw(s);
    expect(html).toContain('id="ol-own-name"');
    expect(html).not.toContain('id="ol-name"');
    typeIn(s, 'ol-own-name', '  1ο Τάγμα ');
    draw(s);
    s.press('Συνέχεια');
    await settle();
    expect(current.self.name).toBe('1ο Τάγμα');
    html = draw(s);
    expect(html).not.toContain('id="ol-own-name"');
    expect(html).toContain('id="ol-name"');
    typeIn(s, 'ol-name', '2ος Λόχος');
    draw(s);
    field(s, 'ol-name').onKeyDown({ key: 'Enter' });
    await settle();
    expect(calls).toEqual(['orgSet:{"name":"  1ο Τάγμα "}', 'orgInvite:2ος Λόχος:company']);
  });
  it('a refused own name stays in its dialog, shows the toast, and the invitation is not asked', async () => {
    const error = nameProblem('α'.repeat(MAX_NAME + 1)) ?? '';
    orgSet.mockResolvedValueOnce({ ok: false, error } as never);
    const s = open(unitNoName, card);
    s.press('Φτιάξε πρόσκληση…');
    draw(s);
    typeIn(s, 'ol-own-name', 'α'.repeat(MAX_NAME + 1));
    draw(s);
    s.press('Συνέχεια');
    await settle();
    const html = draw(s);
    expect(html).toContain('id="ol-own-name"');
    expect(html).not.toContain('id="ol-name"');
    expect(html).toContain(error);
  });
  it('«Συνέχεια» is off while the name is empty, and Enter twice sends one call', async () => {
    const s = open(unitNoName, card);
    s.press('Φτιάξε πρόσκληση…');
    expect(flat(draw(s))).toMatch(/<button[^>]*disabled=""[^>]*>Συνέχεια<\/button>/);
    typeIn(s, 'ol-own-name', '1ο Τάγμα');
    draw(s);
    const keys = field(s, 'ol-own-name').onKeyDown;
    keys({ key: 'Enter' });
    keys({ key: 'Enter' });
    await settle();
    expect(orgSet).toHaveBeenCalledTimes(1);
  });
});

describe('«Στείλε…» with an empty own name', () => {
  const org: OrgFile = { ...plain, parent: above };
  it('asks the own name first, then shows the places', async () => {
    const s = open(org, () => createElement(SendDialog, { org: current, onClose: () => {} }));
    let html = flat(s.render());
    expect(html).toContain('id="ol-own-name"');
    expect(html).not.toContain('Σε USB');
    typeIn(s, 'ol-own-name', '1ος Λόχος');
    draw(s);
    s.press('Συνέχεια');
    await settle();
    html = draw(s);
    expect(html).toContain('Σε USB');
    expect(html).not.toContain('id="ol-own-name"');
  });
  it('a refused own name stays in its dialog with the toast and no places', async () => {
    const error = nameProblem('α'.repeat(MAX_NAME + 1)) ?? '';
    orgSet.mockResolvedValueOnce({ ok: false, error } as never);
    const s = open(org, () => createElement(SendDialog, { org: current, onClose: () => {} }));
    typeIn(s, 'ol-own-name', 'α'.repeat(MAX_NAME + 1));
    draw(s);
    s.press('Συνέχεια');
    await settle();
    const html = draw(s);
    expect(html).toContain('id="ol-own-name"');
    expect(html).not.toContain('Σε USB');
    expect(html).toContain(error);
  });
  it('a named office goes straight to the places', () => {
    const s = open({ ...org, self: { ...org.self, name: '1ος Λόχος' } }, () =>
      createElement(SendDialog, { org: current, onClose: () => {} }),
    );
    const html = flat(s.render());
    expect(html).toContain('Σε USB');
    expect(html).not.toContain('id="ol-own-name"');
  });
});
