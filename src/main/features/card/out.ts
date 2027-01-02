// The three ways out of a paper that is one made .xlsx: Excel, PDF and the print window.
//
// Purpose: `paperOut` writes or shows the made file; all three use the same bytes. Used by the «Ατομική καρτέλα» and
//   the papers of the θάλαμοι.
// Does NOT: make the file or add a history line.
// Owner layer: main (architecture), `features/card`. Imports the exports and print features through their index.
// Why: one way for both papers, so Excel, PDF and print can never differ.
// Covering test: test/card-export-ipc.test.ts, test/room-print-ipc.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { app, dialog, shell } from 'electron';
import type { CardHow } from '../../../core/card';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { win } from '../../app/state';
import { LockedError } from '../../files';
import { writePaper, X } from '../exports';
import { printPreview } from '../print';
import { writeTempPrint } from '../reports/printOnly';
import { paperPdf } from './pdf';

/** A made paper. */
export interface Paper {
  name: string;
  data: Buffer;
  warnings: string[];
  /** the print window offers no «PDF…» */
  noPdf?: true;
}

async function toExcel(paper: Paper): Promise<string> {
  const hash = await X.zipHash(paper.data);
  const w = await serial(() => writePaper(outputDir(), paper.name, paper.data, hash, false));
  shell.openPath(w.out);
  return w.out;
}

/** `null` = the user closed the save window. */
async function toPdf(paper: Paper, own: string): Promise<string | null> {
  const pick = await dialog.showSaveDialog(win!, {
    title: 'Αποθήκευση PDF',
    defaultPath: path.join(outputDir(), paper.name.replace(/\.xlsx$/i, '.pdf')),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (pick.canceled || !pick.filePath) return null;
  const pdf = await paperPdf(paper.name, paper.data, own);
  try {
    await fs.promises.writeFile(pick.filePath, pdf);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') throw new LockedError(pick.filePath);
    throw e;
  }
  shell.openPath(pick.filePath);
  return pick.filePath;
}

/** The temp file goes when the print window closes. */
async function toPrint(paper: Paper, own: string): Promise<string> {
  const t = await writeTempPrint(app.getPath('temp'), crypto.randomUUID(), paper.name, paper.data);
  const p = await printPreview(t.file, undefined, false, false, paper.warnings, t.drop, undefined, own, paper.noPdf);
  if (!p.ok) throw new Error('Δεν άνοιξε η εκτύπωση: ' + p.error);
  return t.file;
}

const OUT: Record<CardHow, (paper: Paper, own: string) => Promise<string | null>> = {
  xlsx: toExcel,
  pdf: toPdf,
  print: toPrint,
};

/**
 * Writes or shows `paper`. `own` = the key of its print choices (the file keeps its own pages). Returns the file, or
 * null when the user closed the save window.
 */
export const paperOut = (paper: Paper, how: CardHow, own: string): Promise<string | null> => OUT[how](paper, own);
