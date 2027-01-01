// The places of other screens a column points to, and the words that all day numbers share.
//
// Purpose: `ScreenRef`, `PAGE` (link per page), `AHEAD_TEXT`, `clockLine`, `hkHourLine`, `PERIOD_LINE`, `fillReport`.
// Does NOT: list the columns (catalogue*.ts) or navigate.
// Owner layer: core/tableview (pure).
// Why: the screen ids are plain text here, so core does not import the renderer routes.
// Covering test: test/tableview-run.test.ts.

/** A link to another screen. */
export interface ScreenRef {
  view: string;
  params?: Record<string, string>;
  label: string;
}
const at = (label: string, view: string, params?: Record<string, string>): ScreenRef => ({
  view,
  label,
  ...(params ? { params } : {}),
});

/** The screens a column can point to. */
export const PAGE = {
  strength: at('Δύναμη', 'strength'),
  guard: at('Υπηρεσίες', 'guard'),
  check: at('Υπηρεσίες › Έλεγχος', 'guard', { gopen: 'check' }),
  leave: at('Άδειες', 'records', { stTab: 'leave' }),
  med: at('Ιατρικά', 'records', { stTab: 'med' }),
  pun: at('Ποινές', 'records', { stTab: 'pun' }),
  moves: at('Κινήσεις', 'records', { stTab: 'kin' }),
  ends: at('Λήξεις', 'ends'),
  people: at('Στρατιώτες', 'people'),
  admin: at('Στρατιώτες › Διοικητικά', 'people'),
  outs: at('Εξοδούχοι', 'outs'),
  requests: at('Αιτήσεις', 'records', { stTab: 'req' }),
  cadre: at('Στελέχη', 'cadre'),
  weapons: at('Οπλισμός', 'weapons'),
  vehicles: at('Οχήματα', 'vehicles'),
  rooms: at('Θάλαμοι', 'rooms'),
  report: at('{ΗΚΑΙ}', 'hkai'),
} as const;

/** «Άλλες μέρες» of a look ahead number, shown when the period holds future days. */
export const AHEAD_TEXT = 'Μετρά μόνο όσα είναι ήδη γραμμένα';
/** «Άλλες μέρες» of a number the app keeps no history of. */
export const NOW_TEXT = 'Κάθε άλλη μέρα δείχνει «—»: η εφαρμογή δεν κρατά τι ίσχυε τότε';
/** The line of a day number of soldiers in a period. */
export const PERIOD_LINE = 'Είναι αριθμός μιας μέρας. Δεν αθροίζεται σε μέρες· στο τέλος του πίνακα δείχνει μέσο όρο';
/** «Ποια ώρα» of a day number of soldiers; `time` = now as «ΩΩ:ΛΛ», `report` = ΗΚΑΙ / ΗΚΑΛ / ΗΚΑΠ. */
export const clockLine = (time: string, hkTime: string, report: string): string =>
  `Σήμερα μετρά τώρα (${time}). Κάθε άλλη μέρα στις ${hkTime}, όπως η ${report}`;
/** «Ποια ώρα» of a number of the report. */
export const hkHourLine = (hkTime: string, report: string): string => `Στις ${hkTime}, η ώρα της ${report}`;
/** Puts the name of the daily report in a text. */
export const fillReport = (t: string, report: string): string => t.split('{ΗΚΑΙ}').join(report);
