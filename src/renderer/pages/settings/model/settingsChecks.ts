// The search rows of the duty check of a period.
//
// Purpose: `CHECK_ROWS` (spread into the rows of settingsIndex.ts).
// Does NOT: search or open anything.
// Owner layer: renderer/pages/settings. Why: settingsIndex.ts is full.
// Covering test: test/duty-totals-screens.test.ts.

const words = 'σύνολα περιόδου Excel εκτύπωση ανά υπηρεσία μέρα εβδομάδα μήνα';

/** As `SettingEntry` of settingsIndex.ts (not imported: that file imports this one). */
interface CheckRow {
  label: string;
  words: string;
  where: { view: string; params: Record<string, string>; screen: string; part: string };
  home: 'duty';
}

export const CHECK_ROWS: CheckRow[] = [
  {
    label: 'Έλεγχος υπηρεσιών σε διάστημα (στρατιώτες)',
    words,
    where: { view: 'guard', params: { gopen: 'totals' }, screen: 'Υπηρεσίες', part: 'Έλεγχος › Σύνολα περιόδου' },
    home: 'duty',
  },
  {
    label: 'Έλεγχος υπηρεσιών σε διάστημα (στελέχη)',
    words,
    where: {
      view: 'cadre',
      params: { cview: 'duty', cpart: 'check' },
      screen: 'Στελέχη',
      part: 'Υπηρεσίες στελεχών › Έλεγχος',
    },
    home: 'duty',
  },
];
