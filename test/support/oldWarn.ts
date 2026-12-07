// The export of a unit's form now adds ONE warning when the form holds a name, a date or a number of another day that the
// map does not write («Το έντυπο έχει N κελιά με ονόματα…», core/excel-in/cellMapOld.ts). The layouts of these tests keep
// a dated title of the unit on purpose; the tests that check the OTHER warnings of the export use `noOld`.
// Covering test: test/cell-map-old.test.ts checks the warning itself.
const OLD_WARNING =
  /^Το έντυπο έχει (1 κελί|\d+ κελιά) με (ονόματα ή αριθμούς άλλης μέρας|κείμενα που αντιγράφηκαν με γραμμές)/;

/** The warnings of an export without the old-cells warning. */
export const noOld = (warnings: string[]): string[] => warnings.filter((w) => !OLD_WARNING.test(w));
