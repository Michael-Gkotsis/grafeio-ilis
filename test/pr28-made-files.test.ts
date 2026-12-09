// PR 2.8: a made file is not written again with the same content; the print mark survives a new write and turns into
// «changed» when the content differs (main/features/exports/outs.ts).
import fs from 'fs';
import os from 'os';
import path from 'path';
import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr28-'));
// only OUTS_FILE is real; every other path constant is an empty text (nothing here reads them)
vi.mock(
  '../src/main/app/paths',
  () =>
    new Proxy({ OUTS_FILE: path.join(dir, 'forms.json') } as Record<string, unknown>, {
      get: (t, k) => (k in t ? t[k as string] : k === 'then' ? undefined : ''),
      has: () => true,
    }),
);

// the duty record also keeps the seats at the print (`printedSeats`)
const { setStore } = await import('../src/main/app/state');
setStore({ state: { guards: { '2099-01-01': { a: 1 } } } } as never);

const { markPrinted, readOuts, rememberOut, sameOnDisk, writeOuts } = await import('../src/main/features/exports/outs');
const { zipHash } = await import('../src/main/ziphash');
const { paperState } = await import('../src/core/forms/paperState');

const xlsx = async (text: string) => {
  const z = new JSZip();
  z.file('a.txt', text);
  return z.generateAsync({ type: 'nodebuffer' });
};

describe('made files', () => {
  it('sameOnDisk is true only for the same content, whatever the zip dates are', async () => {
    const f = path.join(dir, 'x.xlsx');
    fs.writeFileSync(f, await xlsx('one'));
    expect(await sameOnDisk(f, await zipHash(await xlsx('one')))).toBe(true);
    expect(await sameOnDisk(f, await zipHash(await xlsx('two')))).toBe(false);
    expect(await sameOnDisk(path.join(dir, 'none.xlsx'), 'x')).toBe(false);
  });

  it('the print stays after a new write, and a different content makes it «changed»', () => {
    const file = path.join(dir, 'p.xlsx');
    const base = { form: 'froura', kind: 'froura', date: '2099-01-01', file, at: '07:35', hash: 'h1' } as never;
    writeOuts([]);
    rememberOut(base);
    expect(markPrinted(file)).toBe(true);
    expect(markPrinted(path.join(dir, 'other.xlsx'))).toBe(false);
    rememberOut({ ...(base as object), hash: 'h1' } as never);
    let rec = readOuts()[0];
    expect(rec.printedAt).toBeTruthy();
    expect(rec.printedHash).toBe('h1');
    expect(rec.printedSeats).toEqual({ '2099-01-01': { a: 1 } });
    rememberOut({ ...(base as object), hash: 'h2' } as never);
    rec = readOuts()[0];
    const changed = !!rec.printedHash && rec.printedHash !== rec.hash;
    expect(paperState({ ...rec, changed }, '2099-01-01').mark).toBe('changed');
  });
});
