/**
 * The tree, the empty rules, the sample slots, the queue and the names of the development build (`scripts/dev-offices/`).
 * The sample data itself is in `dev-offices-sample.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  createOffice,
  listOffices,
  makeTree,
  removeOffice,
  takeSlot,
  chainNames,
} from '../scripts/dev-offices/offices';
import { dataDirOf, isEmptyData, isEmptyOffice } from '../scripts/dev-offices/empty';
import { emptyFolders } from '../scripts/dev-offices/sampleStart';
import { makeJobs } from '../scripts/dev-offices/jobs';
import { headerLines, kindOfName } from '../scripts/dev-offices/sampleKind';
import { genitive } from '../scripts/dev-offices/sampleSetup';

const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
let root = '';

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-tree-'));
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const TREE = [
  {
    name: 'Ταξιαρχία Α',
    tier: 50,
    children: [
      {
        name: '501 Τάγμα',
        tier: 40,
        children: [
          { name: '1ος Λόχος', tier: 30 },
          { name: '2ος Λόχος', tier: 30 },
        ],
      },
      { name: 'Α/Β', tier: 40 },
    ],
  },
];
const folders = () => listOffices(root).map((o) => o.folder);

describe('the tree of a new dev install', () => {
  it('is made parents first, with one shared folder', () => {
    expect(makeTree(root, TREE)).toEqual([]);
    const all = listOffices(root);
    expect(all.map((o) => [o.folder, o.tier, o.parent]).sort()).toEqual(
      [
        ['1ος Λόχος', 30, '501 Τάγμα'],
        ['2ος Λόχος', 30, '501 Τάγμα'],
        ['501 Τάγμα', 40, 'Ταξιαρχία Α'],
        ['Ταξιαρχία Α', 50, null],
        ['Α_Β', 40, 'Ταξιαρχία Α'],
      ].sort(),
    );
    expect(new Set(all.map((o) => o.shared)).size).toBe(1);
    expect(chainNames(root, '1ος Λόχος')).toEqual(['Ταξιαρχία Α', '501 Τάγμα', '1ος Λόχος']);
  });

  it('a bad node is reported and the rest is made; a tree over the same names changes nothing', () => {
    expect(makeTree(root, 'λάθος')).toHaveLength(1);
    expect(
      makeTree(root, [
        { name: '', tier: 30 },
        { name: 'Λόχος', tier: 30 },
      ]),
    ).toHaveLength(1);
    expect(folders()).toEqual(['Λόχος']);
    expect(makeTree(root, [{ name: 'Λόχος', tier: 30 }])).toHaveLength(1);
    expect(folders()).toEqual(['Λόχος']);
  });

  it('only closed, empty «Λόχος / Ίλη» offices with no job can get data', async () => {
    makeTree(root, TREE);
    const idle = { busy: () => false };
    expect((await emptyFolders(root, WASM, idle)).sort()).toEqual(['1ος Λόχος', '2ος Λόχος']);
    expect(await emptyFolders(root, WASM, { busy: (f) => f === '1ος Λόχος' })).toEqual(['2ος Λόχος']);
    expect(await isEmptyOffice(path.join(root, '501 Τάγμα'), WASM)).toBe(false);
    // a file that cannot be read is not empty
    const data = dataDirOf(path.join(root, '1ος Λόχος'));
    fs.writeFileSync(path.join(data, 'ilh.db'), 'όχι βάση');
    expect(await isEmptyData(data, WASM)).toBe(false);
  });

  it('a slot is one more than the highest and stays with the office', () => {
    makeTree(root, TREE);
    expect(takeSlot(root, '1ος Λόχος')).toBe(1);
    expect(takeSlot(root, '2ος Λόχος')).toBe(2);
    expect(takeSlot(root, '1ος Λόχος')).toBe(1);
    expect(listOffices(root).find((o) => o.folder === '2ος Λόχος')).toMatchObject({ name: '2ος Λόχος', sample: 2 });
  });

  it('an office with a job is not trashed and gets no child', async () => {
    makeTree(root, TREE);
    const busy = (f: string) => f === '1ος Λόχος';
    const trash = async (dir: string) => fs.rmSync(dir, { recursive: true });
    expect(await removeOffice(root, '1ος Λόχος', trash, busy)).toEqual({
      ok: false,
      error: 'Περίμενε να τελειώσει το «1ος Λόχος».',
    });
    expect(createOffice(root, { name: 'Διμοιρία', tier: 20, parent: '1ος Λόχος' }, busy).ok).toBe(false);
    expect(folders()).toHaveLength(5);
  });

  it('runs at most two jobs at once and says which are waiting', async () => {
    const done: (() => void)[] = [];
    let idle = 0;
    const jobs = makeJobs(
      2,
      () => new Promise<void>((resolve) => done.push(resolve)),
      () => idle++,
    );
    for (const f of ['α', 'β', 'γ']) jobs.add(f);
    expect(jobs.add('α')).toBe(false);
    expect([done.length, jobs.count(), jobs.busy('γ')]).toEqual([2, 3, true]);
    done[0]();
    await new Promise((r) => setTimeout(r));
    expect([done.length, jobs.busy('α'), jobs.count()]).toEqual([3, false, 2]);
    done[1]();
    done[2]();
    await new Promise((r) => setTimeout(r));
    expect([jobs.count(), idle]).toEqual([0, 1]);
  });

  it('reads the kind and the header from the names', () => {
    expect(['7η ΙΛΗ', 'ΙΛΗ Α/Β', '8η ίλη'].map(kindOfName)).toEqual(['ili', 'ili', 'ili']);
    expect(['7η Μοίρα', '8η Μοιρα', 'Πυροβολαρχία Α'].map(kindOfName)).toEqual(['pyr', 'pyr', 'pyr']);
    expect(['1ος Λόχος', 'Α/Β', 'Φυλάκιο'].map(kindOfName)).toEqual(['lochos', 'lochos', 'lochos']);
    expect(headerLines(['Μεραρχία', 'Ταξιαρχία Α', '501 Τάγμα', '1ος Λόχος'])).toEqual([
      'ΤΑΞΙΑΡΧΙΑ Α',
      '501 ΤΑΓΜΑ',
      '1ος ΛΟΧΟΣ',
    ]);
    expect(headerLines(['1ος Λόχος'])).toEqual(['1ος ΛΟΧΟΣ', '', '']);
    expect(genitive('4η ΙΛΗ')).toBe('4ης ΙΛΗΣ');
    expect(genitive('1ος ΛΟΧΟΣ')).toBe('1ου ΛΟΧΟΥ');
  });
});
