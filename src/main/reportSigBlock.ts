// The signature rows of a template made by «Φτιάξ' το εδώ» (main/reports.ts `buildTemplate`), moved here as they were.
//
// Purpose: `writeSignatures` writes the one tag row of the form signatures (`sig: 'list'`) or the fixed rows «Ο ΛΟΧΙΑΣ» / «Ο ΔΙΟΙΚΗΤΗΣ»
//   two rows under the table (`'sgt'`, `'both'`), nothing for `'none'`.
// Does NOT: choose the signers or fill the names (fillReport does, when the paper is made) or change what the rows say.
// Owner layer: main. Why: `buildTemplate` is over the function-size ratchet and PC.6d1 added the band row to it, so this block moved
//   out without a change of behavior (the golden bytes of every own form stay the same).
// Covering test: test/pc6d-hk-paper.test.ts (the bytes of a form with no ΗΚΑΙ table), the golden hashes.
import type { BuildOpts } from '../core/model/reportTypes';
import { SIG_TAG } from './sigs';
import { colName, type Sheet } from './xlsx';

const L = (c: number): string => colName(c);
/** The styles the rows use (numbers of the style table of the file). */
export interface SigStyles {
  sig: number;
  sigName: number;
}
/**
 * Writes the signature rows under the table.
 * @param n the number of columns of the sheet, `data` the last data row of the template
 */
export function writeSignatures(ws: Sheet, st: SigStyles, sig: BuildOpts['sig'], n: number, data: number): void {
  if (sig === 'list') {
    // μία γραμμή για όλες: γεμίζει όταν βγαίνει, με τις υπογραφές του εντύπου ή των Ρυθμίσεων
    const sr = data + 2;
    ws.set('A' + sr, SIG_TAG).setStyle('A' + sr, st.sig);
    if (n > 1) {
      for (let c = 2; c <= n; c++) ws.setStyle(L(c) + sr, st.sig);
      ws.addMerge('A' + sr + ':' + L(n) + sr);
    }
  } else if (sig !== 'none') {
    const sr = data + 2;
    const half = Math.max(1, Math.floor(n / 2));
    const left = n > 1 ? 'A' + sr + ':' + L(half) + sr : null;
    ws.set('A' + sr, 'Ο ΛΟΧΙΑΣ').setStyle('A' + sr, st.sig);
    ws.set('A' + (sr + 3), '{ΛΟΧΙΑΣ}').setStyle('A' + (sr + 3), st.sigName);
    if (left && half > 1) {
      ws.addMerge(left);
      ws.addMerge('A' + (sr + 3) + ':' + L(half) + (sr + 3));
    }
    if (sig === 'both') {
      const c1 = n > 1 ? half + 1 : 1,
        rr = n > 1 ? sr : sr + 5;
      ws.set(L(c1) + rr, 'Ο ΔΙΟΙΚΗΤΗΣ').setStyle(L(c1) + rr, st.sig);
      ws.set(L(c1) + (rr + 3), '{ΔΙΟΙΚΗΤΗΣ}').setStyle(L(c1) + (rr + 3), st.sigName);
      if (n > c1) {
        ws.addMerge(L(c1) + rr + ':' + L(n) + rr);
        ws.addMerge(L(c1) + (rr + 3) + ':' + L(n) + (rr + 3));
      }
    }
  }
}
