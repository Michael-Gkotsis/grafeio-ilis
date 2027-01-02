// `campPreview` / `campPrint` in main without Electron: locked, the history line, the temp way and the argument checks.
//
// Covering for: src/main/features/campPrint, src/main/ipc/guards.ts.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createCampService } from '../src/main/features/camp/service';
import { registerCampPrintIpc } from '../src/main/features/campPrint/ipc';
import { guardError, isCampPaper } from '../src/main/ipc/guards';
import { DAY, place, plan, svc } from './support/camp-paper-world';

const spy = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>(),
  audit: [] as unknown[],
  made: [] as unknown[][],
  out: [] as unknown[][],
}));
vi.mock('../src/main/ipc/handle', () => ({
  handle: (name: string, f: (e: unknown, ...a: unknown[]) => Promise<unknown>) => spy.handlers.set(name, f),
}));
vi.mock('../src/main/app/state', () => ({ store: { state: {}, addAudit: (a: unknown) => spy.audit.push(a) } }));
vi.mock('../src/main/app/meta', () => ({ readMeta: () => ({}) }));
vi.mock('../src/main/features/org/poolCache', () => ({ poolsNow: () => [] }));
vi.mock('../src/main/features/commands', () => ({ fail: (e: Error) => ({ ok: false, error: e.message }) }));
vi.mock('../src/main/features/print', () => ({ previewOf: async () => ({ sheets: [] }) }));
vi.mock('../src/main/features/exports', () => ({
  made: async (...a: unknown[]) => {
    spy.made.push(a);
    return { name: 'x.xlsx', data: Buffer.alloc(0), warnings: [] };
  },
}));
vi.mock('../src/main/features/card', () => ({
  paperOut: async (...a: unknown[]) => {
    spy.out.push(a);
    return '/tmp/grafeio-rep-1/x.xlsx';
  },
}));

const png = Buffer.alloc(40);
png.writeUInt32BE(0x89504e47, 0);
png.writeUInt32BE(0x0d0a1a0a, 4);
const job = { plans: ['a'], day: DAY, show: 'names' as const, pics: [{ plan: 'a', png: png.toString('base64') }] };
const call = (name: string, paper: unknown = job) => spy.handlers.get(name)!({}, paper);

let dir = '';
const camp = () => createCampService(dir);
let service: ReturnType<typeof camp>;
beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camp-print-'));
  service = camp();
  registerCampPrintIpc(service);
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('a locked drawing', () => {
  it('prints and previews nothing', async () => {
    for (const name of ['campPreview', 'campPrint'])
      expect(await call(name)).toEqual({ ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' });
    expect(spy.made).toEqual([]);
    expect(spy.out).toEqual([]);
    expect(spy.audit).toEqual([]);
  });
});

describe('an open drawing', () => {
  beforeAll(async () => {
    await service.campCreate('123456');
    await service.campSave([plan([place('Μυστική', [svc('th')])], 'a', 'Μυστικό σχέδιο')]);
  });

  it('takes its sketches from the open file, never from the window', async () => {
    await call('campPreview', { ...job, plans: ['a'] });
    const arg = spy.made.at(-1)![4] as { camp: { plans: { name: string }[] } };
    expect(arg.camp.plans.map((p) => p.name)).toEqual(['Μυστικό σχέδιο']);
  });

  it('prints through the temp way and leaves one history line with no sketch, place or file', async () => {
    await call('campPrint');
    expect(spy.out.at(-1)![1]).toBe('print');
    // the print window may not save a PDF of the locked sketch
    expect(spy.out.at(-1)![0]).toMatchObject({ noPdf: true });
    expect(spy.audit).toHaveLength(1);
    const line = JSON.stringify(spy.audit[0]);
    expect(line).toContain('Εκτύπωση: Σχέδιο στρατοπέδου');
    expect(spy.audit[0]).toMatchObject({ files: [] });
    for (const secret of ['Μυστική', 'Μυστικό', 'x.xlsx']) expect(line).not.toContain(secret);
  });

  it('lets only real PNG pictures into the book', async () => {
    await call('campPrint', { ...job, pics: [{ plan: 'a', png: Buffer.from('<svg/>').toString('base64') }] });
    const arg = spy.made.at(-1)![4] as { camp: { paper: { pics: unknown[] } } };
    expect(arg.camp.paper.pics).toEqual([]);
  });

  it('dates «Χωρίς θέσεις» with the day of the print', async () => {
    await call('campPreview', { ...job, show: 'plain', day: '2020-01-01' });
    expect(spy.made.at(-1)![1]).not.toBe('2020-01-01');
  });

  it('is locked again after «Κλείδωσε»', async () => {
    await service.campLock();
    expect(await call('campPreview')).toMatchObject({ ok: false });
  });
});

describe('what main accepts', () => {
  it('takes a whole job and refuses a broken one', () => {
    expect(isCampPaper(job)).toBe(true);
    expect(isCampPaper({ ...job, noCadre: true })).toBe(true);
    for (const bad of [
      null,
      { ...job, plans: 'a' },
      { ...job, day: '1/1/2027' },
      { ...job, show: 'all' },
      { ...job, noCadre: 'no' },
      { ...job, pics: [{ plan: 1, png: 'x' }] },
    ])
      expect(isCampPaper(bad)).toBe(false);
    expect(guardError('campPrint', [job])).toBeUndefined();
    expect(guardError('campPreview', [{}])).toContain('στρατοπέδου');
  });
});
