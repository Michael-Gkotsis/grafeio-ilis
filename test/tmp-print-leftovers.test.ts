// What a print leaves in the temp folder when the power goes: removed at the next start, and nothing else.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { sweepPrintTemp, TMP_MIN_AGE_MS } from '../src/main/shared/tmpSweep';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-print-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';
const OLD = new Date(Date.now() - TMP_MIN_AGE_MS - 60_000);
const folder = (name: string, old = true) => {
  fs.mkdirSync(path.join(dir, name));
  fs.writeFileSync(path.join(dir, name, 'χαρτί.xlsx'), 'x');
  if (old) fs.utimesSync(path.join(dir, name), OLD, OLD);
};
const file = (name: string, old = true) => {
  fs.writeFileSync(path.join(dir, name), 'x');
  if (old) fs.utimesSync(path.join(dir, name), OLD, OLD);
};

describe('the leftovers of a print', () => {
  it('removes only the old ones with exactly the names of the app', () => {
    folder('grafeio-rep-' + ID);
    folder('grafeio-rep-0a1b2c3d4e5f');
    file(`grafeio-print-${ID}.html`);
    const stay = [
      `grafeio-rep-${ID} - αντίγραφο`,
      'grafeio-rep-1',
      'grafeio-reports',
      'grafeio-xls-cache',
      `grafeio-print-${ID}.html.bak`,
      'grafeio-print-notes.html',
    ];
    stay.map((n, i) => (i < 4 ? folder(n) : file(n)));
    const young = 'grafeio-rep-' + ID.replace('0f', '1f');
    folder(young, false);
    // a file with the name of a folder of the app is not its folder
    file('grafeio-rep-ffffffffffff');
    expect(sweepPrintTemp([dir, dir, path.join(dir, 'none')])).toHaveLength(3);
    expect(fs.readdirSync(dir).sort()).toEqual([...stay, young, 'grafeio-rep-ffffffffffff'].sort());
  });
});
