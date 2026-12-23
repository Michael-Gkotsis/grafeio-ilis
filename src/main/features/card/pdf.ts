// «Αποθήκευση PDF…» of the personal card: the page of the print window, printed to PDF from a hidden window.
//
// Purpose: `cardPdf` turns the Excel bytes of a card into PDF bytes with exactly the pages of the preview.
// Does NOT: ask where to save or write the PDF (ipc.ts), or lay out pages (`printPage` of the print feature does).
// Owner layer: main (architecture), `features/card`.
// Why: the same page as the print window (same preload and sandbox), so what the user saw is what the PDF holds. The page
//   hides its settings on paper and prints only `#out`, which its own script fills (`window.pdfPages`).
// Covering test: test/card-export-ipc.test.ts (the flow, Electron faked), test/print-window-gen.test.ts (the script).
import crypto from 'crypto';
import fs from 'fs';
import { app, BrowserWindow } from 'electron';
import { PRINT_WEB, printPage } from '../print';
import { writeTempPrint } from '../reports/printOnly';
import { CARD_PRINT } from './words';

/**
 * @param name the file name of the card (it shows nowhere in the PDF)
 * @param data the made .xlsx
 * @returns the PDF bytes; every temp file and the hidden window are gone when it returns or throws
 */
export async function cardPdf(name: string, data: Buffer): Promise<Buffer> {
  const xlsx = await writeTempPrint(app.getPath('temp'), crypto.randomUUID(), name, data);
  let tmp = '';
  let pw: BrowserWindow | null = null;
  try {
    tmp = (await printPage(xlsx.file, undefined, false, false, undefined, undefined, CARD_PRINT)).tmp;
    pw = new BrowserWindow({ show: false, width: 1280, height: 880, webPreferences: PRINT_WEB() });
    await pw.loadFile(tmp);
    const pages = await pw.webContents.executeJavaScript('window.pdfPages()');
    if (!pages) throw new Error('Δεν βγήκαν σελίδες για το PDF.');
    return await pw.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
  } finally {
    pw?.destroy();
    if (tmp) fs.rmSync(tmp, { force: true });
    xlsx.drop();
  }
}
