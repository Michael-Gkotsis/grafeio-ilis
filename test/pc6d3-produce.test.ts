// biome-ignore-all format: dense test code, one line per check
// PC.6d3: the ΗΚΑΙ file made from the user's «ΗΚΑΙ» Έντυπο (`hkaiOwn`): front sheet = the Έντυπο, back sheet of the app, the
// file name of the ΗΚΑΙ, the ΗΚΑΙ signers, the fallback when the form is gone, a πυροβολαρχία. Fake names only.
import os from 'os';
import { describe, expect, it, vi } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { AppState } from '../src/shared/domain';
import type { HkTableDef } from '../src/core/hkai/hkTableDef';
import { absKeysOf, kolKeysOf } from '../src/core/people/hkRows';
import { newHkReport } from '../src/core/reports/hkForm';
import type { RepTpl, Report } from '../src/core/model/reportTypes';
import { buildTemplate } from '../src/main/reports';
import { forBuild, withBuilt } from '../src/shared/reports';
import { Workbook } from '../src/main/xlsx';
import { fileNameOf } from '../src/shared/fileNames';
import { fakeState } from './fixtures';

const files = vi.hoisted(() => new Map<string, Buffer>());
vi.mock('electron', () => ({
  app: { getVersion: () => '0.0.0', isPackaged: false, getPath: () => os.tmpdir(), setPath: () => undefined, getAppPath: () => os.tmpdir() },
  BrowserWindow: class {},
  dialog: {},
  shell: {},
}));
vi.mock('../src/main/app/paths', async (orig) => ({ ...(await orig<typeof import('../src/main/app/paths')>()), tplBuf: async (f: string) => files.get(f)! }));

const D = '2026-12-15';
const def = (s: AppState, back?: 'app'): HkTableDef => ({
  word: 'ΗΚΑΙ', who: 'all',
  cols: [...kolKeysOf(s.settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(s.settings.lists)].map((col) => ({ k: 'state' as const, col })),
  rows: { by: 'rank', hideEmpty: true },
  totals: { total: true, kolSum: true, absSum: true, avail: true, rowSums: true },
  ...(back ? { back } : {}),
});
/** A world with the form «ΗΚΑΙ ΑΣΚΗΣΗΣ» saved; `own` = it is chosen instead of the ΗΚΑΙ. */
async function world(back?: 'app', own = true, kind?: 'pyr'): Promise<AppState> {
  let s = fakeState(12);
  const made = newHkReport(s, def(s, back), { id: 'h1', name: 'ΗΚΑΙ ΑΣΚΗΣΗΣ', day: D })!;
  const bo = forBuild(made.build, made.form);
  const b = await buildTemplate(bo, 'blank');
  files.set('hk-test.xlsx', b.data);
  const tpl: RepTpl = { id: 't1', name: 'ΗΚΑΙ ΑΣΚΗΣΗΣ', file: 'hk-test.xlsx', built: made.build, mtime: Date.now() };
  const form: Report = { ...withBuilt(made.form, b, made.build), tpl: 't1' };
  s = { ...s, settings: { ...s.settings, reportTpls: [tpl], reports: [form], ...(own ? { hkaiOwn: 'h1' } : {}), ...(kind ? { unitKind: kind } : {}) } };
  const { setStore } = await import('../src/main/app/state');
  setStore({ state: s } as never);
  return s;
}
const sheetsOf = async (data: Buffer) => (await Workbook.open(data)).sheetNames();

describe('produce with hkaiOwn', () => {
  it('the front sheet is the Έντυπο with the numbers of the day, the file name is the ΗΚΑΙ one, no back without back:app', async () => {
    const s = await world();
    const { produce } = await import('../src/main/features/exports/build');
    const r = await produce('hkai', D, s);
    expect(r.name).toBe(fileNameOf(s.settings, 'hkai', D));
    expect(await sheetsOf(r.data)).toHaveLength(1);
    const wb = await Workbook.open(r.data);
    const g = await wb.values(wb.sheetNames()[0], 200, 40);
    const row = g.find((x) => x.includes('ΓΕΝΙΚΟ ΣΥΝΟΛΟ'))!;
    expect(row).toContain(hkaiCounts(s, D).total);
  });
  it('with back "app" the second sheet is the back page of the app ΗΚΑΙ of that day', async () => {
    const s = await world('app');
    const { produce } = await import('../src/main/features/exports/build');
    const r = await produce('hkai', D, s);
    const names = await sheetsOf(r.data);
    expect(names).toHaveLength(2);
    const wb = await Workbook.open(r.data);
    const g = await wb.values(names[1], 120, 40);
    expect(JSON.stringify(g)).toMatch(/ΕΓΓΡΑΦΕΣ/);
  });
  it('the signatures are the ΗΚΑΙ ones, or the ones given for this time', async () => {
    let s = await world();
    s = { ...s, settings: { ...s.settings, sigs: { ...(s.settings.sigs || {}), hkai: [{ art: 'Ο', title: 'ΔΟΚΙΜΑΣΤΙΚΟΣ ΤΙΤΛΟΣ ΗΚΑΙ', name: 'ΑΛΦΑ ΒΗΤΑ' }] } } as never };
    const { produce } = await import('../src/main/features/exports/build');
    const a = await produce('hkai', D, s);
    const wa = await Workbook.open(a.data);
    expect(JSON.stringify(await wa.values(wa.sheetNames()[0], 200, 40))).toContain('ΑΛΦΑ ΒΗΤΑ');
    const b = await produce('hkai', D, s, [{ art: 'Ο', title: 'ΑΛΛΟΣ ΤΙΤΛΟΣ', name: 'ΓΑΜΜΑ ΔΕΛΤΑ' }]);
    const wb = await Workbook.open(b.data);
    const t = JSON.stringify(await wb.values(wb.sheetNames()[0], 200, 40));
    expect(t).toContain('ΓΑΜΜΑ ΔΕΛΤΑ');
    expect(t).not.toContain('ΑΛΦΑ ΒΗΤΑ');
  });
  it('appTpl or the unit own Excel: the app ΗΚΑΙ as before', async () => {
    const s = await world();
    const { produce } = await import('../src/main/features/exports/build');
    const r = await produce('hkai', D, s, null, undefined, true);
    const wb = await Workbook.open(r.data);
    expect(JSON.stringify(await wb.values(wb.sheetNames()[0], 120, 40))).not.toContain('ΓΕΝΙΚΟ ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ');
    expect(r.warnings || []).toEqual([]);
  });
  it('a form that is gone: the app ΗΚΑΙ and ONE warning', async () => {
    let s = await world();
    s = { ...s, settings: { ...s.settings, reports: [] } };
    const { setStore } = await import('../src/main/app/state');
    setStore({ state: s } as never);
    const { produce } = await import('../src/main/features/exports/build');
    const { HK_OWN_GONE } = await import('../src/main/features/exports/hkOwn');
    const r = await produce('hkai', D, s);
    expect(r.warnings!.filter((w) => w === HK_OWN_GONE)).toHaveLength(1);
    expect(HK_OWN_GONE).toBe('Το έντυπο που έβγαινε αντί για την ΗΚΑΙ δεν υπάρχει πια. Βγήκε η ΗΚΑΙ της εφαρμογής.');
  });
  it('without hkaiOwn the bytes equal the ΗΚΑΙ of the app (no warning)', async () => {
    const s = await world(undefined, false);
    const { produce } = await import('../src/main/features/exports/build');
    const a = await produce('hkai', D, s);
    const b = await produce('hkai', D, { ...s, settings: { ...s.settings, hkaiOwn: undefined } });
    expect(a.data.equals(b.data)).toBe(true);
    expect(a.warnings || []).toEqual(b.warnings || []);
  });
  it('a πυροβολαρχία with hkaiOwn and no file gets its ΗΚΑΠ from the form; without it, the stop stays', async () => {
    const s = await world('app', true, 'pyr');
    const { produce } = await import('../src/main/features/exports/build');
    const { ownOnlyStop, OwnOnlyError } = await import('../src/main/features/exports/forms');
    const r = await produce('hkai', D, s);
    expect(await sheetsOf(r.data)).toHaveLength(1); // no app form: no back page
    expect(ownOnlyStop('hkai', s)).toBeUndefined();
    const none = { ...s, settings: { ...s.settings, hkaiOwn: undefined } };
    expect(ownOnlyStop('hkai', none)).toBeDefined();
    await expect(produce('hkai', D, none)).rejects.toBeInstanceOf(OwnOnlyError);
  });
});
