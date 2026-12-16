// The words of a reading of several month sheets of the duty check (PR 2.20b, sim P-022).
//
// Purpose: `readSheetsText` = the sentences of the result («Διαβάστηκαν τα φύλλα ΝΟΕΜΒΡΙΟΣ, ΔΕΚΕΜΒΡΙΟΣ: 5 υπηρεσίες.»).
// Does NOT: find or read sheets (dutyMonths.ts).
// Owner layer: core/excel-in (pure, no imports). Why apart from dutyMonths.ts: the command `importDuties` needs only
//   these words; importing dutyMonths.ts there pulled the sheet readers into the first bundle of the app (slower start).
// Covering test: test/pr220b-month-sheets.test.ts.

/** A month sheet that is not used: `layout` = other columns, `same` = another sheet already has its month. */
export interface SkippedSheet {
  name: string;
  why: 'layout' | 'same';
}

const list = (names: string[]) => names.join(', ');
/**
 * The sentences of the result of a reading of several sheets.
 * @param read - names of the sheets that were read (the saved one too)
 * @param skipped - month sheets that were not read
 * @param n - duties that passed
 * @returns «Διαβάστηκαν τα φύλλα ΝΟΕΜΒΡΙΟΣ, ΔΕΚΕΜΒΡΙΟΣ: 5 υπηρεσίες.» when more than one sheet was read, and one sentence
 *   for the skipped sheets; empty when the file has only the saved sheet
 */
export function readSheetsText(read: string[], skipped: SkippedSheet[], n: number): string {
  const layout = skipped.filter((x) => x.why === 'layout').map((x) => x.name);
  const same = skipped.filter((x) => x.why === 'same').map((x) => x.name);
  const parts = [
    read.length > 1 ? 'Διαβάστηκαν τα φύλλα ' + list(read) + ': ' + n + (n === 1 ? ' υπηρεσία.' : ' υπηρεσίες.') : '',
    layout.length === 1
      ? 'Δεν διαβάστηκε το φύλλο ' + layout[0] + ': δεν έχει τις ίδιες στήλες.'
      : layout.length
        ? 'Δεν διαβάστηκαν τα φύλλα ' + list(layout) + ': δεν έχουν τις ίδιες στήλες.'
        : '',
    same.length === 1
      ? 'Δεν διαβάστηκε το φύλλο ' + same[0] + ': ο μήνας του υπάρχει ήδη σε άλλο φύλλο.'
      : same.length
        ? 'Δεν διαβάστηκαν τα φύλλα ' + list(same) + ': ο μήνας τους υπάρχει ήδη σε άλλο φύλλο.'
        : '',
  ];
  return parts.filter(Boolean).join(' ');
}
