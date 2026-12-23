// The government gazettes (ΦΕΚ) the app takes its rules from.
//
// Purpose: `FekSource`, `FEK_SOURCES`, `fekSource` and `FEK_CHECKED`, the day the list was last checked.
// Does NOT: say which rule uses which ΦΕΚ (rules.ts) or draw anything; no web links (the PC is offline).
// Owner layer: core/fek (pure: no fs, no Electron, no React).
// Why: the «ΦΕΚ» page of the guide and the «ΦΕΚ» links read one list.
// @decision Michael 23/12 (proposal 17): a page says from which ΦΕΚ each rule comes.
// Covering test: test/fek-registry.test.ts.

/** The keys of the sources. */
export type FekSourceId = 'law5265' | 'kya2016' | 'ranksPerm' | 'ranksEpop' | 'pd130' | 'law5195' | 'kya3267' | 'ya6388' | 'pd48' | 'law2287';

/** One gazette: `name` = the issue («Β΄ 2808/2016»), `law` = what it publishes, `what` = one short Greek line. */
export interface FekSource {
  id: FekSourceId;
  name: string;
  law: string;
  what: string;
}

/** The day the sources were last checked (ISO date). */
export const FEK_CHECKED = '2026-12-23';

/** Every source. */
export const FEK_SOURCES: readonly FekSource[] = [
  { id: 'law5265', name: 'Α΄ 3/2026', law: 'ν. 5265/2026', what: 'Θητεία, απόλυση και νέοι βαθμοί' },
  {
    id: 'kya2016',
    name: 'Β΄ 2808/2016',
    law: 'ΚΥΑ Φ.400/34/292616/Σ.4753',
    what: 'Άδειες· άλλαξε με τα Β΄ 219/2017 και Β΄ 5455/2018',
  },
  { id: 'ranksPerm', name: 'Β΄ 5690/2026', law: 'Απόφαση για τους βαθμούς', what: 'Βαθμοί των μόνιμων' },
  { id: 'ranksEpop', name: 'Β΄ 5727/2026', law: 'Απόφαση για τους βαθμούς', what: 'Βαθμοί των ΕΠΟΠ' },
  { id: 'pd130', name: 'Α΄ 42/1984', law: 'ΠΔ 130/1984', what: 'Οπλίτες και αξιωματικοί' },
  { id: 'law5195', name: 'Α΄ 73/2025', law: 'ν. 5195/2025', what: 'Απαλλαγή μετά από 24ωρη' },
  { id: 'kya3267', name: 'Β΄ 3267/2023', law: 'Απόφαση για τις υπηρεσίες', what: 'Πότε παίρνεται η απαλλαγή' },
  { id: 'ya6388', name: 'Β΄ 6388/2025', law: 'Απόφαση για τα στελέχη', what: 'Ευεργετικά μέτρα των στελεχών' },
  { id: 'pd48', name: 'Α΄ 120/2022', law: 'ΠΔ 48/2022', what: 'Πειθαρχικές ποινές' },
  { id: 'law2287', name: 'Α΄ 20/1995', law: 'ν. 2287/1995', what: 'Στρατιωτικός ποινικός κώδικας: απουσία' },
];

/** The source of an id. */
export const fekSource = (id: FekSourceId): FekSource => FEK_SOURCES.find((s) => s.id === id) as FekSource;
