/**
 * The sample data of the development build (`scripts/dev-offices/sample.ts`): every command goes through for any day and
 * kind, the app opens the file, two offices share no number, and the package reaches the office above.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { makeSample, startOf, type SampleInput } from '../scripts/dev-offices/sample';
import { apply } from '../src/core/commands';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { addDays } from '../src/core/lib/dates';
import { dataDirOf, isEmptyOffice } from '../scripts/dev-offices/empty';
import { createOffice, listOffices, type NewOffice } from '../scripts/dev-offices/offices';
import { Store } from '../src/main/shared/db';
import { loadOrg } from '../src/main/features/org/orgDisk';
import { packFilesIn, takeFilesAsync } from '../src/main/features/org/service';
import { SCHEMA_VERSION } from '../src/main/shared/db/schema';
import type { AppState } from '../src/core/model/state';

const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
let root = '';

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-sample-'));
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const make = (input: NewOffice): string => {
  const r = createOffice(root, input);
  if (!r.ok) throw new Error(r.error);
  return path.join(root, r.folder);
};

const input = (dir: string, over: Partial<SampleInput> = {}): SampleInput => ({
  dir,
  today: '2026-12-29',
  slot: 1,
  lines: ['', '', '1ος ΛΟΧΟΣ'],
  kind: 'lochos',
  wasm: WASM,
  appVersion: '1.0.0',
  ...over,
});

async function read(dir: string): Promise<AppState> {
  const store = new Store(dataDirOf(dir), WASM);
  await store.open();
  const s = store.state;
  store.close();
  return s;
}

describe('the sample data of a dev office', () => {
  it('starts on a Monday six weeks and some days before today', () => {
    for (const d of ['2026-12-29', '2027-01-05', '2028-02-29', '2026-08-15']) {
      const start = startOf(d);
      expect(new Date(start + 'T12:00:00Z').getUTCDay()).toBe(1);
      const back = (Date.parse(d) - Date.parse(start)) / 864e5;
      expect(back).toBeGreaterThanOrEqual(43);
      expect(back).toBeLessThanOrEqual(49);
    }
  });

  const kinds = [
    ['lochos', '1ος ΛΟΧΟΣ'],
    ['ili', '7η ΙΛΗ'],
    ['pyr', '1η ΜΟΙΡΑ'],
  ] as const;
  it.each(['2026-12-29', '2027-01-05', '2028-02-29', '2026-08-15'])(
    'skips no command and leaves no empty seat today, on %s',
    async (today) => {
      for (const [i, [kind, name]] of kinds.entries()) {
        const dir = make({ name: `${name} ${i}`, tier: 30 });
        const r = await makeSample(input(dir, { today, kind, slot: i + 1, lines: ['', '', name] }));
        expect(r.skipped, `${kind} ${today}`).toEqual([]);
        expect(r.emptyToday, `${kind} ${today}`).toEqual([]);
        expect(r.soldiers).toBeGreaterThanOrEqual(120);
        expect(r.soldiers).toBeLessThanOrEqual(150);
        expect(r.cadre).toBe(22);
        const s = await read(dir);
        const days = Array.from({ length: 51 }, (_, k) => addDays(today, k - 43));
        expect(ruleBreaks(s, days), `${kind} ${today}`).toEqual([]);
        for (const d of days.filter((x) => x < today)) {
          expect(Object.keys(s.guards[d] ?? {}).length, `seats ${d}`).toBeGreaterThan(20);
          expect(s.hd?.[d]?.ilxos && s.hd[d].dn, `order ${d}`).toBeTruthy();
        }
        expect(s.settings.mode).toBe('unit');
        expect(s.settings.unitKind).toBe(kind);
        expect(s.settings.setupDone).toBe(today);
        expect(s.people.filter((p) => p.active && p.inOn! > startOf(today))).toEqual([]);
        expect(fs.readdirSync(dataDirOf(dir)).filter((f) => f.startsWith('.sample-'))).toEqual([]);
      }
    },
    120_000,
  );

  it('two offices share no ΑΣΜ, weapon number or ΑΜ', async () => {
    const states = [];
    for (const slot of [1, 2]) {
      const dir = make({ name: `Λόχος ${slot}`, tier: 30 });
      await makeSample(input(dir, { slot }));
      states.push(await read(dir));
    }
    const numbers = (s: AppState) => ({
      asm: s.people.map((p) => p.asm ?? ''),
      weapon: [...s.people, ...s.cadreList].flatMap((x) => (x.weapon ? [x.weapon] : [])),
      am: s.cadreList.map((c) => c.am ?? ''),
    });
    const [a, b] = states.map(numbers);
    for (const key of ['asm', 'weapon', 'am'] as const)
      expect(
        a[key].filter((x) => b[key].includes(x)),
        key,
      ).toEqual([]);
    expect(states[0].people.map((p) => p.last)).not.toEqual(states[1].people.map((p) => p.last));
  }, 60_000);

  it('keeps the old database, fills an empty office once and refuses a full one', async () => {
    const dir = make({ name: 'Λόχος', tier: 30 });
    const data = dataDirOf(dir);
    const store = new Store(data, WASM);
    await store.open();
    store.close();
    fs.writeFileSync(path.join(data, 'meta.json'), JSON.stringify({ usbDir: '/x' }));
    expect(await isEmptyOffice(dir, WASM)).toBe(true);
    const old = fs.readFileSync(path.join(data, 'ilh.db'));
    await makeSample(input(dir));
    expect(fs.readFileSync(path.join(data, 'ilh.πριν-το-δείγμα.db')).equals(old)).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(data, 'meta.json'), 'utf8'))).toMatchObject({
      usbDir: '/x',
      seenAudit: 0,
      dbSwap: expect.any(String),
    });
    expect(fs.readdirSync(path.join(data, 'Πρότυπα εντύπων'))).toHaveLength(3);
    expect(await isEmptyOffice(dir, WASM)).toBe(false);
    await expect(makeSample(input(dir))).rejects.toThrow('έχει ήδη δεδομένα');
  }, 60_000);

  it('an office with only a note of the user is not empty', async () => {
    const dir = make({ name: 'Λόχος', tier: 30 });
    const store = new Store(dataDirOf(dir), WASM);
    await store.open();
    const now = { today: '2026-12-29', newId: () => 'n1' };
    store.commit(apply(store.state, { t: 'addNote', note: { text: 'ΔΟΚΙΜΗ' } }, now).state);
    store.flush();
    store.close();
    expect(await isEmptyOffice(dir, WASM)).toBe(false);
  });

  it('a package lands in the shared folder and the office above takes it', async () => {
    const unit = make({ name: '501 Τάγμα', tier: 40 });
    const company = make({ name: '1ος Λόχος', tier: 30, parent: path.basename(unit) });
    await makeSample(input(company, { lines: ['', '501 ΤΑΓΜΑ', '1ος ΛΟΧΟΣ'] }));
    const shared = listOffices(root).find((o) => o.folder === path.basename(unit))!.shared!;
    const files = packFilesIn(shared);
    expect(files).toHaveLength(1);
    const above = dataDirOf(unit);
    const check = new Store(above, WASM);
    await check.open();
    const taken = await takeFilesAsync(
      { dataDir: above, schema: SCHEMA_VERSION, validate: (f) => check.validate(f) },
      loadOrg(above),
      files,
      async () => null,
    );
    check.close();
    expect(taken.lines.map((l) => l.status)).toEqual(['new']);
    expect(loadOrg(dataDirOf(company)).sent?.full).toBe(true);
  }, 60_000);
});
