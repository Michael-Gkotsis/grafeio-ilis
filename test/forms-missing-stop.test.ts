// P-224: a unit form file that is missing gives a stop with `missing`: the window offers only the form of the app.
import os from 'os';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getVersion: () => '0.0.0',
    isPackaged: false,
    getPath: () => os.tmpdir(),
    setPath: () => undefined,
    getAppPath: () => os.tmpdir(),
  },
  BrowserWindow: class {},
  dialog: {},
  shell: {},
}));

describe('MissingTplError', () => {
  it('is a TemplateError with the way out in its words, and tplStopOf says `missing`', async () => {
    const { MissingTplError, tplStopOf } = await import('../src/main/features/exports/forms');
    const { TemplateError } = await import('../src/main/exports');
    const { fakeState } = await import('./fixtures');
    const e = new MissingTplError('/gone/ΥΠΗΡΕΣΙΕΣ.xlsx');
    expect(e).toBeInstanceOf(TemplateError);
    expect(e.message).toContain('Δεν βρέθηκε το αρχείο /gone/ΥΠΗΡΕΣΙΕΣ.xlsx.');
    expect(e.message).toContain('Ρυθμίσεις › Αρχεία Excel');
    expect(e.message).toContain("βγάλ' το με το έντυπο της εφαρμογής");
    const s = fakeState();
    expect(tplStopOf('hkai', s, e)).toEqual({ form: 'hkai', file: 'ΥΠΗΡΕΣΙΕΣ.xlsx', missing: true });
    expect(tplStopOf('outs', s, e)).toMatchObject({ form: 'outs', missing: true });
    expect(tplStopOf('check', s, e)).toBeUndefined();
    expect(tplStopOf('hkai', s, new Error('x'))).toBeUndefined();
  });
});
