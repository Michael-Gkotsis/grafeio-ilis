// L3.2: which desk may change what: the tables of areas, the guard of the commands, the undo, the IPC table and the jobs.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { setStore, store as liveStore } from '../src/main/app/state';
import { guardChecks, ipcRefusal, ownsJob, setDeskOrg } from '../src/main/app/deskGuard';
import { KV_KEYS } from '../src/main/shared/db/kv';
import { GUARD } from '../src/shared/ipc/guard';
import { INVOKE } from '../src/shared/ipc/contract';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { emptyState } from '../src/core/model/state';
import {
  AREA_IDS,
  AREA_OF_TABLE,
  KV_DESK,
  SETTINGS_DESK,
  TABLE_DESK,
  addDesk,
  areasChanged,
  deskRefusal,
  maskChange,
  readOrg,
  type DeskArea,
  type OrgFile,
} from '../src/core/org';
import { deskAreaOf, deskNote } from '../src/renderer/shared/model/deskNote';
import { IPC_DESK, deskAreasOf } from '../src/main/ipc/deskAreas';
import { fakeState } from './fixtures';

const electron = vi.hoisted(() => ({ handlers: new Map<string, (...a: unknown[]) => unknown>() }));
vi.mock('electron', () => ({
  ipcMain: { handle: (c: string, f: (...a: unknown[]) => unknown) => electron.handlers.set(c, f) },
  app: { isPackaged: false, getPath: () => os.tmpdir(), setPath: () => {}, getVersion: () => '1.0.0' },
}));

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const D = '2026-10-15';
const ctx: Ctx = { today: D, newId: () => 'q1' };

/** An org file for the PC `self`: the main desk plus «2ο Γραφείο» (`d2`) with `areas`. */
function orgOf(self: string, areas: DeskArea[] = ['people']): OrgFile {
  const base = { ...readOrg(null, () => 'office-1'), desk: self };
  const r = addDesk({ ...base, desk: 'main' }, '2ο Γραφείο', areas, 'd2');
  if (!r.ok) throw new Error(r.error);
  return { ...r.org, desk: self };
}

/** One sample command for each area (and one for `'any'`), with the area it must touch. */
const SAMPLES: [string, Command, DeskArea | 'any'][] = [
  ['people', { t: 'updatePerson', person: { ...fakeState(3).people[0], monthMax: 4 } } as Command, 'people'],
  [
    'status',
    { t: 'declare', cmd: { type: 'AGN', pids: [1], from: D, to: '2026-10-16' } } as unknown as Command,
    'status',
  ],
  ['duty', { t: 'setNightTraining', date: D, on: true }, 'duty'],
  ['hkai', { t: 'setHkaiManual', date: D, manual: { cells: { r1: { adik: 2 } }, text: {} } } as Command, 'hkai'],
  [
    'assets',
    { t: 'saveAsset', asset: { cat: 'tyfekia', type: 'G3A3', no: 'Ι-1', state: 'ok' }, date: D } as Command,
    'assets',
  ],
  ['forms', { t: 'setSettings', settings: { unitName: '5ης ΙΛΗΣ' }, text: 'δ' }, 'forms'],
  ['any', { t: 'setSettings', settings: { tz: 'system' }, text: 'δ' }, 'any'],
];

describe('the tables cover every key', () => {
  it('every record table, KV_KEYS item and settings key has an entry with a known value', () => {
    expect(Object.keys(TABLE_DESK).sort()).toEqual(Object.keys(AREA_OF_TABLE).sort());
    expect(Object.keys(KV_DESK).sort()).toEqual([...KV_KEYS].sort());
    const full: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const k of Object.keys(full)) expect(SETTINGS_DESK, k).toHaveProperty(k);
    const ok = new Set<string>([...AREA_IDS, 'any', 'local', 'keys']);
    for (const v of [...Object.values(TABLE_DESK), ...Object.values(KV_DESK), ...Object.values(SETTINGS_DESK)])
      expect(ok.has(v)).toBe(true);
    expect(KV_DESK.settings).toBe('keys');
  });
  it('the notes ids are random, so notes are free; the per-PC marks are free', () => {
    expect(KV_DESK.notes).toBe('any');
    for (const k of ['lastExpire', 'analyses', 'anaDefs'] as const) expect(KV_DESK[k]).toBe('any');
    expect(KV_DESK.printed).toBe('local'); // L3.3a: never travels
  });
  it('areasChanged finds the area of each sample command', () => {
    const s = fakeState(3);
    for (const [name, cmd, area] of SAMPLES) {
      const next = apply(s, cmd, ctx).state;
      expect([name, [...areasChanged(s, next)]]).toEqual([name, area === 'any' ? [] : [area]]);
    }
  });
  it('a rebuilt equal settings value is no change; two settings keys give two areas', () => {
    const s = emptyState();
    const same = { ...s, settings: { ...s.settings, holidays: { ...s.settings.holidays } } };
    expect(areasChanged(s, same).size).toBe(0);
    const two = { ...s, settings: { ...s.settings, unitName: 'Χ', fixed: { ly: 1 } } };
    expect([...areasChanged(s, two)].sort()).toEqual(['duty', 'forms']);
  });
});

describe('deskRefusal', () => {
  it('null for the owner, the name of the owner desk for the others (first area not owned)', () => {
    const forDesk2 = orgOf('d2');
    expect(deskRefusal(forDesk2, ['people'])).toBeNull();
    expect(deskRefusal(forDesk2, ['status'])).toBe('Αυτό το αλλάζει το Κύριο γραφείο.');
    const forMain = orgOf('main');
    expect(deskRefusal(forMain, ['status', 'duty'])).toBeNull();
    expect(deskRefusal(forMain, ['duty', 'people'])).toBe('Αυτό το αλλάζει το 2ο Γραφείο.');
  });
});

describe('maskChange: a command keeps the parts of the areas this desk owns', () => {
  const prev = fakeState(3);
  const leave = { id: 's-new', pid: 1, type: 'AGN', from: D, to: '2026-10-16' };
  const next = {
    ...prev,
    statuses: [...prev.statuses, leave as never],
    guards: { [D]: {} },
    settings: { ...prev.settings, unitName: 'Νέο', blocks: [], tz: 'system' as const },
  };

  it('a leave on the desk of «Καταστάσεις» keeps the leave and puts back the seats and the duty settings of 3ο', () => {
    const r = maskChange(orgOf('d2', ['status', 'forms']), prev, next as never);
    if (!r.ok) throw new Error(r.error);
    expect(r.dropped).toEqual(['duty']);
    expect(r.state.statuses).toBe(next.statuses);
    expect(r.state.guards).toBe(prev.guards);
    expect(r.state.settings.blocks).toBe(prev.settings.blocks);
    expect(r.state.settings.unitName).toBe('Νέο');
    expect(r.state.settings.tz).toBe('system'); // a mark of this PC always stays
  });

  it('a change only in areas of other desks is refused; all owned = the same state back', () => {
    const r = maskChange(orgOf('d2', ['people']), prev, { ...prev, guards: { [D]: {} } as never });
    expect(r).toEqual({ ok: false, error: 'Αυτό το αλλάζει το Κύριο γραφείο.' });
    const all = maskChange(orgOf('main', ['people']), prev, next as never);
    expect(all).toEqual({ ok: true, state: next, dropped: [] });
  });

  it('a settings key that is new in the change is removed when its area is not owned', () => {
    const p2 = { ...prev, settings: { ...prev.settings } };
    delete (p2.settings as Record<string, unknown>).dutyStart;
    const n2 = { ...p2, statuses: [...p2.statuses, leave as never], settings: { ...p2.settings, dutyStart: '14:00' } };
    const r = maskChange(orgOf('d2', ['status']), p2, n2 as never);
    if (!r.ok) throw new Error(r.error);
    expect('dutyStart' in r.state.settings).toBe(false);
  });
});

describe('the guard in runCmd and undo (real Store)', () => {
  let dir = '';
  const call = (name: string, ...a: unknown[]) => electron.handlers.get(INVOKE[name as 'run'].channel)!({}, ...a);
  beforeAll(async () => {
    const { registerCommandsIpc, onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
    registerCommandsIpc((r) => (r.ok ? { ok: true, changes: {}, newAudit: [], text: r.text } : r), [], {
      daily() {},
      hold() {},
      kindsOf: () => new Set(),
      HOLD_UNDO: '',
      scheduleAuto() {},
      notify() {},
    });
  });
  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-desk-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit({ ...fakeState(3), settings: st.state.settings });
    setStore(st);
  });
  afterEach(() => {
    setDeskOrg(null);
    liveStore.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('a desk that owns an area runs its command; another area is refused and nothing is written', () => {
    setDeskOrg(orgOf('d2'));
    const audits = liveStore.audit().length;
    for (const [name, cmd, area] of SAMPLES) {
      const before = liveStore.state;
      const r = call('run', cmd) as { ok: boolean; error?: string };
      if (area === 'people' || area === 'any') expect([name, r.ok]).toEqual([name, true]);
      else {
        expect([name, r]).toEqual([name, { ok: false, error: 'Αυτό το αλλάζει το Κύριο γραφείο.', proposeTo: { id: 'main', name: 'Κύριο γραφείο' } }]); // L3.4: the offer to the owner desk
        expect(liveStore.state).toBe(before);
      }
    }
    expect(liveStore.audit().length).toBe(audits + 2);
  });

  it('the main desk is refused only for the area another desk owns', () => {
    setDeskOrg(orgOf('main'));
    const ok = SAMPLES.filter(([, c]) => (call('run', c) as { ok: boolean }).ok).map(([n]) => n);
    expect(ok).toEqual(['status', 'duty', 'hkai', 'assets', 'forms', 'any']);
  });

  it('undo is refused when this desk no longer owns the areas of the action, and works again when it does', () => {
    setDeskOrg(orgOf('d2'));
    expect((call('run', SAMPLES[0][1]) as { ok: boolean }).ok).toBe(true);
    const after = liveStore.state;
    setDeskOrg(orgOf('d2', ['status'])); // the people moved to the main desk
    const r = call('undo') as { ok: boolean; error?: string };
    expect(r).toEqual({ ok: false, error: 'Αυτό το αλλάζει το Κύριο γραφείο.' });
    expect(liveStore.state).toBe(after);
    setDeskOrg(orgOf('d2'));
    expect((call('undo') as { ok: boolean }).ok).toBe(true);
  });

  it('an office with no desks never calls the guard', () => {
    const was = guardChecks();
    const lone = readOrg(null, () => 'o');
    setDeskOrg(lone);
    for (const [, c] of SAMPLES) call('run', c);
    call('undo');
    expect(guardChecks()).toBe(was);
    expect(ipcRefusal('all')).toBeNull();
    expect(ownsJob('people')).toBe(true);
    setDeskOrg(orgOf('d2'));
    call('run', { t: 'setNightTraining', date: '2026-10-20', on: true });
    expect(guardChecks()).toBeGreaterThan(was);
  });
});

describe('the IPC table', () => {
  it('every method the child-scope guard blocks has a decision, and no decision is left over', () => {
    const blocked = Object.entries(GUARD)
      .filter(([, k]) => k === 'fail')
      .map(([n]) => n)
      .sort();
    expect(Object.keys(IPC_DESK).sort()).toEqual(blocked);
  });
  it('handle() refuses a method that writes before it runs; the free and cmd methods are not checked up front', async () => {
    const { handle } = await import('../src/main/ipc/handle');
    const roster = vi.fn(() => ({ ok: true }));
    const esso = vi.fn(() => ({ ok: true }));
    handle('applyRoster', roster as never);
    handle('essoStart', esso as never);
    const run = (m: 'applyRoster' | 'essoStart') => electron.handlers.get(INVOKE[m].channel)!({}, 'tok', false);
    setDeskOrg(null);
    expect(run('applyRoster')).toEqual({ ok: true });
    setDeskOrg(orgOf('d2', ['status'])); // this PC = d2, owns only the status area
    expect(run('applyRoster')).toEqual({ ok: false, error: 'Αυτό το αλλάζει το Κύριο γραφείο.' });
    expect(roster).toHaveBeenCalledTimes(1); // (only the call with no desks so far)
    setDeskOrg(orgOf('d2')); // owns «people»
    expect(run('applyRoster')).toEqual({ ok: true });
    setDeskOrg(orgOf('main')); // main owns every area but «people»
    expect(run('applyRoster')).toEqual({ ok: false, error: 'Αυτό το αλλάζει το 2ο Γραφείο.' });
    expect(run('essoStart')).toEqual({ ok: false, error: 'Αυτό το αλλάζει το 2ο Γραφείο.' });
    expect(esso).not.toHaveBeenCalled();
    setDeskOrg(null);
    expect(deskAreasOf('restoreBackup')).toBeNull();
    expect(deskAreasOf('applyRoster')).toEqual(['people']);
    expect(deskAreasOf('essoStart')).toBe('all');
  });
});

describe('automatic jobs', () => {
  it('ownsJob: true with no desks and on the owner, false elsewhere', () => {
    setDeskOrg(null);
    expect(ownsJob('status')).toBe(true);
    setDeskOrg(orgOf('d2'));
    expect(ownsJob('people')).toBe(true);
    expect(ownsJob('status')).toBe(false);
    setDeskOrg(orgOf('main'));
    expect(ownsJob('status')).toBe(true);
    expect(ownsJob('people')).toBe(false);
    setDeskOrg(null);
  });
  it('daily(): the status job runs on the desk that owns status and is skipped on another', async () => {
    const { daily } = await import('../src/main/features/autowrite/daily');
    const { onCommandApplied } = await import('../src/main/features/commands');
    onCommandApplied(() => {});
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-desk-'));
    const st = new Store(dir, WASM);
    await st.open();
    const open = { id: 's1', pid: 1, type: 'AGN', from: '2020-01-01', to: '2020-01-02', open: true, at: '' };
    const base = fakeState(2);
    st.commit({ ...base, settings: st.state.settings, statuses: [open as never] });
    setStore(st);
    setDeskOrg(orgOf('d2')); // owns people only
    daily();
    expect(st.state.statuses[0].to).toBe('2020-01-02');
    setDeskOrg(orgOf('main')); // owns status
    daily();
    expect(st.state.statuses[0].to).not.toBe('2020-01-02');
    setDeskOrg(null);
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('the words on the screens', () => {
  it('the area of a screen and of a section of Ρυθμίσεις', () => {
    expect(deskAreaOf('people')).toBe('people');
    expect(deskAreaOf('outs')).toBe('status');
    expect(deskAreaOf('guard')).toBe('duty');
    expect(deskAreaOf('hd')).toBe('hkai');
    expect(deskAreaOf('vehicles')).toBe('assets');
    expect(deskAreaOf('home')).toBeNull();
    expect(deskAreaOf('templates', 'duty')).toBe('duty');
    expect(deskAreaOf('templates', 'look')).toBeNull();
    expect(deskAreaOf('templates')).toBeNull();
  });
  it('a sentence only with desks and only for an area this desk does not own', () => {
    expect(deskNote(null, 'people')).toBeNull();
    expect(
      deskNote(
        readOrg(null, () => 'o'),
        'people',
      ),
    ).toBeNull();
    const org = orgOf('main');
    expect(deskNote(org, 'people')).toBe('Τα στοιχεία των στρατιωτών τα αλλάζει το 2ο Γραφείο.');
    expect(deskNote(org, 'guard')).toBeNull();
    expect(deskNote(orgOf('d2'), 'guard')).toBe('Τις υπηρεσίες τις αλλάζει το Κύριο γραφείο.');
    expect(deskNote(orgOf('d2'), 'templates', 'rooms')).toBeNull();
    expect(deskNote(org, 'templates', 'rooms')).toBe('Τα στοιχεία των στρατιωτών τα αλλάζει το 2ο Γραφείο.');
  });
});
