// The drawing of the camp to a file and from a file: the code, the three states of the office, the limits.
//
// Covering for: src/main/features/camp/move.ts (through service.ts). All names are invented.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campChoices } from '../src/core/camp/links';
import { CAMP_LIMITS } from '../src/core/camp/readCamp';
import type { CampPlan } from '../src/core/camp/types';
import { CAMP_FILE, pickFolder } from '../src/main/features/camp/copies';
import { MAX_FILE } from '../src/main/features/camp/move';
import { open, WRONG_CODE } from '../src/main/features/camp/seal';
import { createCampService } from '../src/main/features/camp/service';
import { addPlace, makeCampItem, newCampPlan } from '../src/renderer/widgets/camp/model/draw';
import { fakeState } from './fixtures';

const MINE = 'δικός-κωδικός';
const THEIRS = 'άλλος-κωδικός';
const NOT_DONE = { ok: false, error: 'Δεν έγινε. Δοκίμασε ξανά.' };

const made: string[] = [];
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camp-move-'));
  made.push(dir);
  return dir;
};
afterAll(() => made.map((d) => fs.rmSync(d, { recursive: true, force: true })));
afterEach(() => {
  vi.restoreAllMocks();
});

const plan = (id: string, name = 'Αυλή'): CampPlan => ({
  id,
  name,
  w: 1000,
  h: 800,
  items: [{ id: 'i', k: 'place', x: 0, y: 0, w: 40, h: 40, links: [{ t: 'svc', id: 'b1', name: 'Πύλη' }] }],
});

let dir = '';
let out = '';
let target = '';
let now = 0;
const service = () => createCampService(dir, () => now);
const local = () => path.join(dir, CAMP_FILE);

/** A file of another office at `target` with `plans`. */
const theirFile = async (plans: CampPlan[]) => {
  const camp = createCampService(tmp());
  await camp.campCreate(THEIRS);
  await camp.campSave(plans);
  expect(await camp.exportCamp(target)).toEqual({ ok: true });
};

beforeEach(() => {
  dir = tmp();
  out = tmp();
  target = path.join(out, 'stratopedo-01-01-2027.gls');
  now = 0;
});

describe('«Αποθήκευση σε αρχείο…»', () => {
  it('writes a locked copy that opens with the code in use, and only while open', async () => {
    const camp = service();
    expect(await camp.exportCamp(target)).toMatchObject({ ok: false });
    await camp.campCreate(MINE);
    await camp.campSave([plan('p1')]);
    expect(await camp.exportCamp(target)).toEqual({ ok: true });
    expect(fs.readFileSync(target, 'utf8')).not.toContain('Πύλη');
    const found = await open(fs.readFileSync(target), MINE);
    expect(found.ok && JSON.parse(found.json)).toEqual({ v: 1, plans: [plan('p1')] });
    expect(fs.readdirSync(out)).toEqual([path.basename(target)]);
    await camp.campLock();
    expect(await camp.exportCamp(target)).toMatchObject({ ok: false });
  });

  it('says a fixed sentence when the file cannot be written', async () => {
    const camp = service();
    await camp.campCreate(MINE);
    const r = await camp.exportCamp(path.join(out, 'δεν-υπάρχει', 'x.gls'));
    expect(r).toEqual({ ok: false, error: 'Το αρχείο δεν αποθηκεύτηκε.' });
  });

  it('holds no name of a person', async () => {
    const state = fakeState(20);
    const choices = campChoices(state.settings);
    let n = 0;
    const newId = () => 'x' + ++n;
    const sketch = choices.reduce((p, c) => addPlace(p, c, makeCampItem(newId))?.plan ?? p, newCampPlan([], newId));
    const camp = service();
    await camp.campCreate(MINE);
    await camp.campSave([sketch]);
    await camp.exportCamp(target);
    const found = await open(fs.readFileSync(target), MINE);
    const json = found.ok ? found.json : '';
    expect(json).toContain(choices[0]!.name);
    const words = state.people.flatMap((p) => [p.last, p.first, p.asm, p.phone]).filter((w) => w && w.length > 2);
    expect(words.length).toBeGreaterThan(20);
    expect(words.filter((w) => json.includes(w!))).toEqual([]);
  });
});

describe('«Άνοιξε από αρχείο…»', () => {
  it('with no drawing here: the file becomes the drawing and its code the code', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    expect(await camp.pickCamp(target)).toEqual({ ok: true, name: 'stratopedo-01-01-2027.gls' });
    const peek = await camp.campPeek(THEIRS, [{ t: 'svc', id: 'b8', name: 'Σκοπιά' }]);
    expect(peek).toMatchObject({ ok: true, sketches: 1, places: 1, here: 'none' });
    expect(JSON.stringify(peek)).not.toContain('Αυλή');
    expect(fs.existsSync(local())).toBe(false);
    const key = peek.ok ? peek.matches[0]!.key : '';
    const done = await camp.campImport({ [key]: 'b8' });
    expect(done.ok && done.plans[0]!.items[0]!.links).toEqual([{ t: 'svc', id: 'b8', name: 'Σκοπιά' }]);
    expect(await camp.campState()).toMatchObject({ state: 'open' });
    // the key in use is not the zeroed one
    expect(await camp.campSave([plan('p2')])).toMatchObject({ ok: true });
    expect(await service().campOpen(THEIRS)).toEqual({ ok: true, plans: [plan('p2')] });
    expect(await camp.campImport({})).toEqual(NOT_DONE);
  });

  it('a wrong code counts and waits, together with the codes of the own drawing', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.pickCamp(target);
    for (let i = 0; i < 5; i++) expect(await camp.campPeek('λάθος-' + i, [])).toEqual({ ok: false, error: WRONG_CODE });
    expect(await camp.campPeek(THEIRS, [])).toEqual({ ok: false, error: 'Περίμενε 30 δευτερόλεπτα.' });
    expect(await camp.campImport({})).toEqual(NOT_DONE);
    now = 30_000;
    expect(await camp.campPeek(THEIRS, [])).toMatchObject({ ok: true });
  });

  it('with an open drawing: adds to it and keeps the code here', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.campCreate(MINE);
    await camp.campSave([plan('p1')]);
    await camp.pickCamp(target);
    expect(await camp.campPeek(THEIRS, [{ t: 'svc', id: 'b1', name: 'Πύλη' }])).toMatchObject({ here: 'open' });
    const done = await camp.campImport({});
    expect(done.ok && done.plans.map((p) => p.name)).toEqual(['Αυλή', 'Αυλή (2)']);
    expect(done.ok && done.plans[1]!.id).not.toBe('p1');
    expect(await service().campOpen(MINE)).toEqual(done);
    expect(await service().campOpen(THEIRS)).toEqual({ ok: false, error: WRONG_CODE });
  });

  it('with a locked drawing: the old file keeps a dated name', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.campCreate(MINE);
    await camp.campLock();
    const old = fs.readFileSync(local());
    await camp.pickCamp(target);
    expect(await camp.campPeek(THEIRS, [])).toMatchObject({ here: 'locked' });
    expect(await camp.campImport({})).toMatchObject({ ok: true });
    const kept = fs.readdirSync(dir).filter((f) => f !== CAMP_FILE);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatch(/^stratopedo-\d\d-\d\d-\d{4}\.gls$/);
    expect(fs.readFileSync(path.join(dir, kept[0]!))).toEqual(old);
    // the dated file opens again the same way, with its old code
    expect(await camp.pickCamp(path.join(dir, kept[0]!))).toMatchObject({ ok: true });
    expect(await camp.campPeek(MINE, [])).toMatchObject({ ok: true, here: 'open', sketches: 0 });
  });

  it('a write that fails puts the locked drawing back', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.campCreate(MINE);
    await camp.campLock();
    const old = fs.readFileSync(local());
    await camp.pickCamp(target);
    await camp.campPeek(THEIRS, []);
    vi.spyOn(fs, 'writeSync').mockImplementation(() => {
      throw new Error('full');
    });
    expect(await camp.campImport({})).toEqual({ ok: false, error: 'Το σχέδιο δεν αποθηκεύτηκε.' });
    expect(fs.readdirSync(dir)).toEqual([CAMP_FILE]);
    expect(fs.readFileSync(local())).toEqual(old);
    expect(await camp.campState()).toEqual({ ok: true, state: 'locked' });
    vi.restoreAllMocks();
    // the file is still in memory, so the user can try again
    expect(await camp.campImport({})).toMatchObject({ ok: true });
  });

  it('refuses more sketches than the limit and adds none', async () => {
    const plans = (n: number) => Array.from({ length: n }, (_, i) => plan('p' + i, 'Σ' + i));
    await theirFile(plans(CAMP_LIMITS.plans - 1));
    const camp = service();
    await camp.campCreate(MINE);
    await camp.campSave(plans(2));
    await camp.pickCamp(target);
    await camp.campPeek(THEIRS, []);
    expect(await camp.campImport({})).toMatchObject({ ok: false, error: expect.stringContaining('20 σχέδια') });
    expect(await camp.campState()).toMatchObject({ plans: plans(2) });
  });

  it('does not read a file over 5 MB, also one that grew after the choice', async () => {
    const camp = service();
    fs.writeFileSync(target, Buffer.alloc(MAX_FILE + 1));
    const read = vi.spyOn(fs, 'readFileSync');
    const big = { ok: false, error: 'Το αρχείο είναι πολύ μεγάλο για σχέδιο στρατοπέδου.' };
    expect(await camp.pickCamp(target)).toEqual(big);
    fs.writeFileSync(target, 'x');
    await camp.pickCamp(target);
    fs.writeFileSync(target, Buffer.alloc(MAX_FILE + 1));
    expect(await camp.campPeek(THEIRS, [])).toEqual(big);
    expect(read).not.toHaveBeenCalled();
    expect(await camp.pickCamp(path.join(out, 'όχι.gls'))).toMatchObject({ ok: false });
  });

  it('forgets the file on «Άκυρο» and on lock', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.pickCamp(target);
    await camp.campPeek(THEIRS, []);
    await camp.campDrop();
    expect(await camp.campImport({})).toEqual(NOT_DONE);
    expect(await camp.campPeek(THEIRS, [])).toEqual(NOT_DONE);
    await camp.pickCamp(target);
    await camp.campPeek(THEIRS, []);
    await camp.campLock();
    expect(await camp.campImport({})).toEqual(NOT_DONE);
    expect(fs.existsSync(local())).toBe(false);
  });

  it('does nothing when the drawing here changed after the window said what happens', async () => {
    await theirFile([plan('p1')]);
    const camp = service();
    await camp.pickCamp(target);
    await camp.campPeek(THEIRS, []);
    await camp.campCreate(MINE);
    expect(await camp.campImport({})).toEqual(NOT_DONE);
    expect(await camp.campState()).toMatchObject({ state: 'open', plans: [] });
  });
});

describe('the folder where «Διάλεξε αρχείο…» starts', () => {
  it('is the data folder only when it has an earlier drawing and none is open', () => {
    const data = tmp();
    fs.writeFileSync(path.join(data, CAMP_FILE), '');
    expect(pickFolder(data, '/docs', false)).toBe('/docs');
    fs.writeFileSync(path.join(data, 'stratopedo-01-01-2027 (2).gls'), '');
    expect(pickFolder(data, '/docs', false)).toBe(data);
    expect(pickFolder(data, '/docs', true)).toBe('/docs');
  });
});
