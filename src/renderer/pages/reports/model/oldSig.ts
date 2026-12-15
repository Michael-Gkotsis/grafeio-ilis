// Έντυπα › form page «Υπογραφές» (a file of the user): the old names under a signature and the answer to each.
// Purpose: `oldSigRows` (the names the file has that the form no longer writes, with the answer so far), `setOldSig`
//   (the new `Report.oldSig` after an answer), `oldSigSay` (the sentence above the rows).
// Does NOT: read the file (main sends `TplInspect.sigNames`), save the form (the page does) or clear a cell (main, at the export).
// Owner layer: renderer/pages/reports. Why: P-187, the sergeant found no way to take the old commander out of the paper.
// Covering test: test/pr225-old-signers.test.ts.
import type { TplInspect } from '../../../../shared/api';
import type { Settings } from '../../../../shared/domain';
import type { Report } from '../../../../shared/reports';
import { sigNameKey } from '../../../../core/reports/oldSigners';
import { currentNames } from '../../../../core/reports/oldSigNames';

/** One old name of the file and what the user said about it (`undefined` = no answer yet). */
export interface OldSigRow {
  text: string;
  key: string;
  answer?: 'empty' | 'keep';
}

/** The old names of the file: the ones under a signature that are not a signer the form writes now. */
export function oldSigRows(
  insp: Pick<TplInspect, 'sigNames'> | null,
  r: Pick<Report, 'sigs' | 'oldSig'>,
  st: Pick<Settings, 'signers' | 'sigs'>,
  signers: { sergeant: string; commander: string },
): OldSigRow[] {
  const now = currentNames(st, r, signers).map(sigNameKey);
  return (insp?.sigNames || [])
    .filter((x) => !now.some((c) => c.length >= 5 && (x.key === c || x.key.includes(c) || c.includes(x.key))))
    .map((x) => ({ ...x, ...(r.oldSig?.[x.key] ? { answer: r.oldSig[x.key] } : {}) }));
}

/** `Report.oldSig` after the user answered for `key`; `null` takes the answer back (the field goes when empty). */
export function setOldSig(r: Pick<Report, 'oldSig'>, key: string, answer: 'empty' | 'keep' | null): Report['oldSig'] {
  const { [key]: _gone, ...rest } = r.oldSig || {};
  const next = answer ? { ...rest, [key]: answer } : rest;
  return Object.keys(next).length ? next : undefined;
}

/** «Το αρχείο έχει 2 παλιά ονόματα κάτω από υπογραφές: …» */
export const oldSigSay = (rows: OldSigRow[]): string =>
  rows.length === 1
    ? 'Το αρχείο έχει ένα όνομα κάτω από υπογραφή που η εφαρμογή δεν γράφει πια.'
    : 'Το αρχείο έχει ' + rows.length + ' ονόματα κάτω από υπογραφές που η εφαρμογή δεν γράφει πια.';
