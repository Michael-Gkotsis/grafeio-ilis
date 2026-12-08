// The soldiers who have no row in a sheet the app writes to (PR 2.3, P-023).
//
// Purpose: `noRowNames` (the names a duty-check plan could not place, without its own notes), `noRowText` (the sentence of a
//   write result) and `noRowShort` (the line of «Σήμερα»).
// Does NOT: find the rows (dutyCheckBack.ts does) or write anything.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: the automatic write put 9 of 16 duties into the unit's file and said nothing about the 7 men with no row; the
//   sergeant saw less than the truth. The write result and «Σήμερα» now name them.
// Covering test: test/pr23-linked-excel.test.ts.

const SHOWN = 12; // names in a sentence; the rest is «και N ακόμα»

/** The names in `notFound` (a plan also puts notes there, in brackets). */
export const noRowNames = (notFound: string[]): string[] => notFound.filter((x) => !x.startsWith('('));

const list = (names: string[]) =>
  names.slice(0, SHOWN).join(', ') + (names.length > SHOWN ? ' και ' + (names.length - SHOWN) + ' ακόμα' : '');

/** «3 στρατιώτες δεν έχουν γραμμή στο φύλλο «ΔΕΚΕΜΒΡΙΟΣ»: …, και δεν γράφτηκαν οι υπηρεσίες τους». */
export const noRowText = (names: string[], sheet: string): string =>
  names.length +
  (names.length === 1 ? ' στρατιώτης δεν έχει' : ' στρατιώτες δεν έχουν') +
  ' γραμμή στο φύλλο «' +
  sheet +
  '» και δεν ' +
  (names.length === 1 ? 'γράφτηκε η υπηρεσία του' : 'γράφτηκαν οι υπηρεσίες τους') +
  ': ' +
  list(names);

/** The line of «Σήμερα»: «δεν έχουν γραμμή: …». */
export const noRowShort = (names: string[]): string =>
  names.length +
  (names.length === 1 ? ' στρατιώτης δεν έχει γραμμή' : ' στρατιώτες δεν έχουν γραμμή') +
  ': ' +
  list(names);
