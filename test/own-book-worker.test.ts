// The app's own Excel books on the Excel thread: the same name, bytes and marks as in the main process, for every kind
// that needs no drawing, and the local way when the thread does not answer.
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { build } from 'esbuild';
import * as excel from '../src/main/excel';
import { off, useWorker, workerUp } from '../src/main/offload';
import { ownBook, type MadeArg, type OwnBookKind } from '../src/main/ownBook';
import { cardMenu, defaultPick } from '../src/core/card';
import { apply } from '../src/shared/commands';
import { fakeState } from './fixtures';

const DAY = '2026-10-12';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-books-'));
const src = (n: string) => path.join(__dirname, '..', 'src', 'main', n);
const s = apply(fakeState(40), { t: 'autofill', date: DAY }, { today: DAY, newId: () => 'x' }).state;
const nobody = () => Promise.reject(new Error('the thread did not make it'));

beforeAll(async () => {
  const common = { bundle: true, platform: 'node', target: 'node16', format: 'cjs', logLevel: 'error' } as const;
  await Promise.all(
    ['worker', 'excel'].map((n) =>
      build({ ...common, entryPoints: [src(n + '.ts')], outfile: path.join(dir, n + '.js'), external: ['electron'] }),
    ),
  );
  useWorker(path.join(dir, 'worker.js'));
}, 60_000);

const who = { k: 'p' as const, id: s.people[0].id };
const CASES: [OwnBookKind, MadeArg?][] = [
  ['lists'],
  ['rosterPrint'],
  ['rosterPreview'],
  ['cadre'],
  ['imer', { from: '2026-10-01', to: DAY }],
  ['cadreLeave', { year: 2026 }],
  ['cadrePlan', { ym: '2026-10', filter: 'all' }],
  ['cadreDuty', { ym: '2026-10' }],
  ['dutyTotals', { who: 'soldiers', from: '2026-09-04', to: DAY }],
  ['monthCal', { ym: '2026-10' }],
  ['unitSum', { lines: [] }],
  ['personCard', { who, pick: defaultPick(cardMenu(s, who, { k: 'all' }, DAY), { k: 'all' }) }],
  ['assets', { rows: [] }],
  ['vehicles'],
  ['weapons'],
];

describe('own books on the Excel thread', () => {
  it.each(CASES)('%s is the same file', async (what, arg) => {
    const here = await ownBook(excel, s, what, DAY, arg);
    const there = await off('ownBook', [what, DAY, arg], nobody, s);
    expect(workerUp()).toBe(true);
    expect(Buffer.isBuffer(there.data)).toBe(true);
    expect(there.data.equals(here.data)).toBe(true);
    expect({ ...there, data: 0 }).toEqual({ ...here, data: 0 });
  });
  it('the table of «Αναλύσεις» is the same file', async () => {
    const parts = [{ title: 'Κατά θάλαμο', heads: ['ΘΑΛΑΜΟΣ', 'ΔΥΝΑΜΗ'], rows: [['Θ1', 12]] }];
    const here = await excel.analysisBook('Δοκιμή', parts, DAY, s);
    const there = await off('analysisBook', ['Δοκιμή', parts, DAY], nobody, s);
    expect(there.name).toBe(here.name);
    expect(there.data.equals(here.data)).toBe(true);
  });
  it('an error of a book comes back as an error, not as a file', async () => {
    await expect(off('ownBook', ['imer', DAY], nobody, s)).rejects.not.toThrow('the thread did not make it');
  });
});
