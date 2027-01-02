// The print window of the camp has no «PDF…»: the button is not drawn and main refuses the request too.
import { describe, expect, it, vi } from 'vitest';

const spy = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown) => Promise<unknown>>(),
  dialogs: 0,
  job: {} as { noPdf?: true; file: string },
}));

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp' },
  BrowserWindow: { fromWebContents: () => null },
  dialog: {
    showSaveDialog: async () => {
      spy.dialogs++;
      return { canceled: true };
    },
  },
}));
vi.mock('../src/main/ipc/handle', () => ({
  handle: () => {},
  handlePrint: (name: string, f: (e: unknown) => Promise<unknown>) => spy.handlers.set(name, f),
}));
vi.mock('../src/main/app/dirs', () => ({ outputDir: () => '/tmp' }));
vi.mock('../src/main/app/meta', () => ({ readMeta: () => ({}), writeMeta: () => {} }));
vi.mock('../src/main/features/print/prefs', () => ({ savePrintPrefs: () => {} }));
vi.mock('../src/main/app/state', () => ({ store: {} }));
vi.mock('../src/main/features/commands', () => ({ fail: (error: string) => ({ ok: false, error }) }));
vi.mock('../src/main/features/exports', () => ({ markPrinted: () => false }));
vi.mock('../src/main/features/forms', () => ({ knownPath: () => false }));
vi.mock('../src/main/features/sources', () => ({ notify: () => {} }));
vi.mock('../src/main/features/print/preview', () => ({
  printJobs: { get: () => spy.job },
  printPreview: async () => ({ ok: true }),
}));

import { previewHtml } from '../src/main/print';
import { registerPrintOutputIpc } from '../src/main/features/print/ipc';

const doc = { css: '', sheets: [] } as unknown as Parameters<typeof previewHtml>[0];
const button = (html: string) => /<button type="button" id="pdf"[^>]*>/.exec(html)![0];

describe('a print window with no PDF', () => {
  it('draws the button only without the flag, and without it the page is the same', () => {
    expect(button(previewHtml(doc, 'a.xlsx', { noPdf: true }))).toContain('hidden');
    expect(button(previewHtml(doc, 'a.xlsx'))).toBe('<button type="button" id="pdf">');
    expect(previewHtml(doc, 'a.xlsx', { noPdf: false })).toBe(previewHtml(doc, 'a.xlsx'));
  });

  it('is refused by main with no save window', async () => {
    registerPrintOutputIpc();
    spy.job = { noPdf: true, file: '/tmp/a.xlsx' };
    expect(await spy.handlers.get('pdf')!({ sender: {} })).toMatchObject({ ok: false });
    expect(spy.dialogs).toBe(0);
    spy.job = { file: '/tmp/a.xlsx' };
    await spy.handlers.get('pdf')!({ sender: {} });
    expect(spy.dialogs).toBe(1);
  });
});
