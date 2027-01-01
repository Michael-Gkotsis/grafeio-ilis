// The locked drawing of the camp: the reader, the encryption, the states of the service and the copies.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMP_LIMITS, readCamp } from '../src/core/camp/readCamp';
import { bringCamp, CAMP_FILE, copyCamp } from '../src/main/features/camp/copies';
import { BAD_FILE, codeProblem, newKey, open, seal, sealWith, WRONG_CODE } from '../src/main/features/camp/seal';
import { createCampService } from '../src/main/features/camp/service';
import { registerBackupFoldersIpc } from '../src/main/features/backups/folders';
import { registerDiagIpc } from '../src/main/features/diag/ipc';
import { Store } from '../src/main/shared/db';
import { campMock } from '../src/renderer/shared/api/campMock';
import type { CampPlan } from '../src/core/camp/types';

const dirs = vi.hoisted(() => {
  const handlers: Record<string, () => unknown> = {};
  return { data: '', backups: '', chosen: [] as string[], handlers };
});
vi.mock('electron', () => ({
  app: {},
  shell: {},
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: dirs.chosen }) },
}));
vi.mock('../src/main/app/paths', () => ({
  get DATA() {
    return dirs.data;
  },
  get BACKUPS() {
    return dirs.backups;
  },
  USB_DIR: 'Γραφείο Ίλης αντίγραφα',
  USB_KEEP: 10,
  USER_TPL: '',
}));
vi.mock('../src/main/app/meta', () => ({
  FLAGS: '',
  readFlags: () => ({}),
  readMeta: () => ({}),
  writeMeta: () => {},
}));
vi.mock('../src/main/app/dirs', () => ({ outputDir: () => '' }));
vi.mock('../src/main/app/state', () => ({
  win: {},
  store: {
    validate: () => '',
    addAudit: () => {},
    backup: (_label: string, dir: string) => {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, 'ilh_2027-01-01_120000_usb.db');
      fs.writeFileSync(file, 'db');
      return file;
    },
  },
}));
vi.mock('../src/main/ipc/handle', () => ({
  handle: (method: string, fn: () => unknown) => {
    dirs.handlers[method] = fn;
  },
}));
vi.mock('../src/main/features/commands', () => ({ fail: (e: unknown) => ({ ok: false, error: e }), runCmd: () => {} }));
vi.mock('../src/main/features/autowrite', () => ({ writeLog: [] }));
vi.mock('../src/main/offload', () => ({ workerUp: () => false }));

const CODE = 'Σκοπιά-2027';
const SECRET = 'Πύλη του φανταστικού στρατοπέδου';
const plan: CampPlan = {
  id: 'p1',
  name: 'Κάτω αυλή',
  w: 20000,
  h: 15000,
  items: [
    {
      id: 'i1',
      k: 'place',
      x: 100,
      y: 200,
      w: 300,
      h: 300,
      label: SECRET,
      links: [{ t: 'svc', id: 'g', name: 'Πύλη' }],
    },
  ],
};

const tmps: string[] = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-camp-'));
  tmps.push(d);
  return d;
};
afterAll(() => {
  for (const d of tmps) fs.rmSync(d, { recursive: true, force: true });
});

const repo = path.join(__dirname, '..');

describe('the reader', () => {
  it('drops junk and repeats and never throws', () => {
    for (const junk of [null, 1, 'x', [], {}, { plans: 5 }, { plans: [null, 1, {}] }])
      expect(readCamp(junk)).toEqual({ v: 1, plans: [] });
    const item = { id: 'a', k: 'box', x: 0, y: 0, w: 1, h: 1 };
    const read = readCamp({
      plans: [
        {
          ...plan,
          items: [item, item, { ...item, id: '' }, { ...item, id: 'b', x: Number.NaN }, { ...item, id: 'c', k: 3 }],
        },
        { ...plan },
        { ...plan, id: 'p2', w: '5' },
      ],
    });
    expect(read.plans.map((p) => p.id)).toEqual(['p1']);
    expect(read.plans[0].items).toEqual([item]);
  });

  it('keeps unknown kinds, fields and link types', () => {
    const raw = {
      ...plan,
      later: 1,
      items: [
        {
          id: 'n',
          k: 'tower-of-2028',
          x: 1,
          y: 2,
          w: 3,
          h: 4,
          glow: true,
          links: [{ t: 'drone', any: 2 }, { t: 'cadre', id: 'd', name: 'ΑΥΔΜ', extra: 1 }, { t: 'svc' }, 7],
        },
      ],
    };
    const [p] = readCamp({ plans: [raw] }).plans;
    expect(p).toMatchObject({ later: 1 });
    expect(p.items[0]).toMatchObject({ k: 'tower-of-2028', glow: true });
    expect(p.items[0].links).toEqual([
      { t: 'drone', any: 2 },
      { t: 'cadre', id: 'd', name: 'ΑΥΔΜ', extra: 1 },
    ]);
  });

  it('cleans points and cuts to the limits', () => {
    const line = (id: string, pts: unknown) => ({ id, k: 'fence', x: 0, y: 0, w: 10, h: 0, pts, closed: 'yes' });
    const long = Array.from({ length: CAMP_LIMITS.points + 5 }, (_, i) => [i, 0]);
    const many = Array.from({ length: CAMP_LIMITS.items + 5 }, (_, i) => line('m' + i, long));
    const [p] = readCamp({
      plans: [{ ...plan, items: [line('one', [[0, 0]]), line('bad', 'x'), line('ok', [[0, 0], [1], [5, -2]])] }],
    }).plans;
    expect(p.items).toEqual([
      {
        id: 'ok',
        k: 'fence',
        // the box follows the points, not the file
        x: 0,
        y: -2,
        w: 5,
        h: 2,
        pts: [
          [0, 2],
          [5, 0],
        ],
      },
    ]);
    const text = 'α'.repeat(500);
    const [big] = readCamp({
      plans: [
        { ...plan, name: text, items: [{ ...many[0], phone: text, note: text }, ...many.slice(1)] },
        ...Array.from({ length: 30 }, (_, i) => ({ ...plan, id: 'x' + i })),
      ],
    }).plans;
    expect(big.items).toHaveLength(CAMP_LIMITS.items);
    expect(big.items[0].pts).toHaveLength(CAMP_LIMITS.points);
    expect([big.name.length, big.items[0].phone?.length, big.items[0].note?.length]).toEqual([60, 30, 300]);
    expect(readCamp({ plans: Array.from({ length: 30 }, (_, i) => ({ ...plan, id: 'x' + i })) }).plans).toHaveLength(
      20,
    );
  });
});

describe('the encryption', () => {
  const json = JSON.stringify({ v: 1, plans: [plan] });

  it('opens with the same code, also in the other Unicode form, and hides the text', async () => {
    const bytes = await seal(json, CODE);
    expect(bytes.toString('utf8')).not.toContain(SECRET);
    expect(bytes.toString('utf8')).not.toContain(CODE);
    const found = await open(bytes, CODE.normalize('NFD'));
    expect(found.ok && found.json).toBe(json);
    expect(await open(bytes, CODE + ' ')).toEqual({ ok: false, error: WRONG_CODE });
  });

  it('gives a new iv and new bytes at every save', async () => {
    const key = await newKey(CODE);
    const [a, b] = [sealWith(key, json), sealWith(key, json)].map((x) => JSON.parse(x.toString()));
    expect(a.iv).not.toBe(b.iv);
    expect(a.data).not.toBe(b.data);
    expect(a.salt).toBe(b.salt);
  });

  it('refuses a changed byte in every part', async () => {
    const box = JSON.parse((await seal(json, CODE)).toString());
    const flipped = (text: string) => {
      const b = Buffer.from(text, 'base64');
      b[0] ^= 1;
      return b.toString('base64');
    };
    const tries = (change: object) => open(Buffer.from(JSON.stringify({ ...box, ...change })), CODE);
    for (const part of ['salt', 'iv', 'tag', 'data'])
      expect(await tries({ [part]: flipped(box[part]) })).toEqual({ ok: false, error: WRONG_CODE });
    expect(await tries({ r: 4 })).toEqual({ ok: false, error: WRONG_CODE });
    const cutTag = Buffer.from(box.tag, 'base64').subarray(0, 4).toString('base64');
    for (const bad of [{ v: 2 }, { kdf: 'x' }, { N: 2 ** 24 }, { N: 30000 }, { r: 1000 }, { p: 99 }, { tag: cutTag }])
      expect(await tries(bad)).toEqual({ ok: false, error: BAD_FILE });
    expect(await open(Buffer.from('junk'), CODE)).toEqual({ ok: false, error: BAD_FILE });
    expect(await open(Buffer.from('null'), CODE)).toEqual({ ok: false, error: BAD_FILE });
  });

  it('wants a code of 6 to 100 characters', () => {
    expect([codeProblem('12345'), codeProblem('x'.repeat(101)), codeProblem(123456)].every(Boolean)).toBe(true);
    expect(codeProblem('      ')).toBeNull();
  });
});

describe('the service', () => {
  let dir = '';
  let now = 0;
  const service = () => createCampService(dir, () => now);
  const file = () => path.join(dir, CAMP_FILE);
  beforeEach(() => {
    dir = tmp();
    now = 0;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('goes from none to open to locked, and a new start is locked', async () => {
    const camp = service();
    expect(await camp.campState()).toEqual({ ok: true, state: 'none' });
    expect(await camp.campSave([plan])).toMatchObject({ ok: false });
    expect(await camp.campOpen(CODE)).toMatchObject({ ok: false });
    expect(await camp.campCreate('123')).toMatchObject({ ok: false });
    expect(await camp.campCreate(CODE)).toEqual({ ok: true, plans: [] });
    expect(await camp.campCreate(CODE)).toMatchObject({ ok: false });
    expect(await camp.campSave([plan, { id: '' } as CampPlan])).toEqual({ ok: true, plans: [plan] });
    expect(await camp.campSave(null as unknown as CampPlan[])).toMatchObject({ ok: false });
    expect(await camp.campState()).toEqual({ ok: true, state: 'open', plans: [plan] });
    expect(fs.readFileSync(file(), 'utf8')).not.toContain(SECRET);
    expect(fs.readdirSync(dir)).toEqual([CAMP_FILE]);
    expect(await camp.campLock()).toEqual({ ok: true });
    expect(await camp.campState()).toEqual({ ok: true, state: 'locked' });
    const next = service();
    expect(await next.campState()).toEqual({ ok: true, state: 'locked' });
    expect(await next.campOpen(CODE)).toEqual({ ok: true, plans: [plan] });
  });

  it('writes a missing file again and does not mix two calls', async () => {
    const camp = service();
    await camp.campCreate(CODE);
    fs.rmSync(file());
    expect(await camp.campSave([plan])).toMatchObject({ ok: true });
    const [changed, saved] = await Promise.all([camp.campChangeCode(CODE, 'νέος-κωδικός'), camp.campSave([])]);
    expect([changed.ok, saved.ok]).toEqual([true, true]);
    expect(await service().campOpen('νέος-κωδικός')).toEqual({ ok: true, plans: [] });
    expect(await service().campOpen(CODE)).toEqual({ ok: false, error: WRONG_CODE });
  });

  it('changes the code with a new salt, only with the right old one', async () => {
    const camp = service();
    await camp.campCreate(CODE);
    await camp.campLock();
    const before = JSON.parse(fs.readFileSync(file(), 'utf8')).salt;
    expect(await camp.campChangeCode('λάθος-εδώ', 'νέος-κωδικός')).toEqual({ ok: false, error: WRONG_CODE });
    expect(await camp.campChangeCode(CODE, '1')).toMatchObject({ ok: false });
    expect(await camp.campChangeCode(CODE, 'νέος-κωδικός')).toEqual({ ok: true });
    expect(JSON.parse(fs.readFileSync(file(), 'utf8')).salt).not.toBe(before);
    expect(await camp.campState()).toEqual({ ok: true, state: 'locked' });
  });

  it('waits 30 seconds after 5 wrong codes in a row', async () => {
    const camp = service();
    await camp.campCreate(CODE);
    await camp.campLock();
    for (let i = 0; i < 4; i++) await camp.campOpen('λάθος-' + i);
    expect(await camp.campOpen(CODE)).toMatchObject({ ok: true });
    await camp.campLock();
    for (let i = 0; i < 5; i++) expect(await camp.campOpen('λάθος-' + i)).toEqual({ ok: false, error: WRONG_CODE });
    expect(await camp.campOpen(CODE)).toEqual({ ok: false, error: 'Περίμενε 30 δευτερόλεπτα.' });
    expect(await camp.campChangeCode(CODE, 'νέος-κωδικός')).toMatchObject({ ok: false });
    now = 29_500;
    expect(await camp.campOpen(CODE)).toEqual({ ok: false, error: 'Περίμενε 1 δευτερόλεπτα.' });
    now = 30_000;
    expect(await camp.campOpen(CODE)).toMatchObject({ ok: true });
  });

  it('forget keeps the old file under a dated name', async () => {
    const camp = service();
    expect(await camp.campForget()).toMatchObject({ ok: false });
    await camp.campCreate(CODE);
    const first = await camp.campForget();
    await camp.campCreate(CODE);
    const second = await camp.campForget();
    const names = fs.readdirSync(dir).sort();
    expect(names).toHaveLength(2);
    expect(names.every((n) => /^stratopedo-\d\d-\d\d-\d{4}( \(2\))?\.gls$/.test(n))).toBe(true);
    expect(first.ok && second.ok && [first.file, second.file].sort()).toEqual(names);
    expect(await camp.campState()).toEqual({ ok: true, state: 'none' });
    const kept = await open(fs.readFileSync(path.join(dir, names[0])), CODE);
    expect(kept.ok).toBe(true);
  });

  it('says a file of another format does not read, and does not count it as a wrong code', async () => {
    fs.writeFileSync(file(), 'junk');
    const camp = service();
    for (let i = 0; i < 7; i++) expect(await camp.campOpen(CODE)).toEqual({ ok: false, error: BAD_FILE });
  });

  it('never puts the content or the code in an error', async () => {
    const camp = service();
    await camp.campCreate(CODE);
    const loop = { ...plan } as CampPlan & { self?: unknown };
    loop.self = loop;
    const answer = await camp.campSave([loop]);
    expect(answer.ok).toBe(false);
    expect(JSON.stringify(answer)).not.toContain(SECRET);
    expect(await camp.campState()).toMatchObject({ state: 'open', plans: [] });
  });
});

describe('the browser mock', () => {
  it('has the same states and remembers the code', async () => {
    expect(await campMock.campState()).toEqual({ ok: true, state: 'none' });
    await campMock.campCreate(CODE);
    await campMock.campSave([plan]);
    await campMock.campLock();
    expect(await campMock.campOpen('123456')).toEqual({ ok: false, error: WRONG_CODE });
    expect(await campMock.campOpen(CODE)).toEqual({ ok: true, plans: [plan] });
    await campMock.campForget();
    expect(await campMock.campState()).toEqual({ ok: true, state: 'none' });
  });
});

describe('the copies', () => {
  beforeEach(() => {
    dirs.data = tmp();
    dirs.backups = path.join(dirs.data, 'backups');
  });

  it('goes to the USB as it is, over the older copy', async () => {
    registerDiagIpc({ startupMs: () => 0 });
    const usb = tmp();
    dirs.chosen = [usb];
    const copy = path.join(usb, 'Γραφείο Ίλης αντίγραφα', CAMP_FILE);
    expect(await dirs.handlers.usbCopy()).toMatchObject({ ok: true });
    expect(fs.existsSync(copy)).toBe(false);
    for (const text of ['one', 'two']) {
      fs.writeFileSync(path.join(dirs.data, CAMP_FILE), text);
      await dirs.handlers.usbCopy();
      expect(fs.readFileSync(copy, 'utf8')).toBe(text);
    }
  });

  it('comes back with a copy only when this PC has none', async () => {
    registerBackupFoldersIpc();
    const from = tmp();
    fs.writeFileSync(path.join(from, 'ilh_2027-01-01_120000_usb.db'), 'db');
    fs.writeFileSync(path.join(from, CAMP_FILE), 'theirs');
    dirs.chosen = [path.join(from, 'ilh_2027-01-01_120000_usb.db')];
    const mine = path.join(dirs.data, CAMP_FILE);
    expect(await dirs.handlers.importBackup()).toMatchObject({ ok: true });
    expect(fs.readFileSync(mine, 'utf8')).toBe('theirs');
    fs.writeFileSync(mine, 'mine');
    await dirs.handlers.importBackup();
    expect(fs.readFileSync(mine, 'utf8')).toBe('mine');
  });

  it('does nothing with no file', () => {
    const [a, b] = [tmp(), tmp()];
    copyCamp(a, b);
    bringCamp(a, b);
    expect(fs.readdirSync(b)).toEqual([]);
  });

  it('is in no daily backup, package or ΕΣΣΟ archive', async () => {
    const data = tmp();
    const store = new Store(data, path.join(repo, 'node_modules/sql.js/dist/sql-wasm.wasm'));
    await store.open();
    fs.writeFileSync(path.join(data, CAMP_FILE), 'locked');
    store.backup('ημερήσιο');
    store.close();
    expect(fs.readdirSync(path.join(data, 'backups')).filter((n) => !n.endsWith('.db'))).toEqual([]);
    // the packages (.gil, .gid, .gdk) and the archive take the database and listed files: none of them names this one
    const sources = ['src/main/features/org', 'src/main/features/esso', 'src/main/shared/db', 'src/core/org']
      .flatMap((d) => fs.readdirSync(path.join(repo, d)).map((n) => path.join(repo, d, n)))
      .concat(path.join(repo, 'src/main/esso.ts'))
      .filter((f) => f.endsWith('.ts'));
    const naming = sources.filter((f) =>
      /stratopedo|CAMP_FILE|features\/camp|\.\.\/camp/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(sources.length).toBeGreaterThan(40);
    expect(naming).toEqual([]);
  });
});
