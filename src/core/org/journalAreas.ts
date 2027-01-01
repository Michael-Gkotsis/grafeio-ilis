// The data areas of the change list «journal» (schema step 3, L2.5).
//
// Purpose: `AREAS` (id + Greek label), `AREA_OF_TABLE` and `AREA_OF_KV`: which area every database table and every `kv`
//   key belongs to, so each journal row says which part of the data it changes.
// Does NOT: read or write the journal (main/shared/db/journal.ts), know the list of `KV_KEYS` (main; a test and a type
//   check in journal.ts keep both lists equal) or decide who may see an area (later phases).
// Owner layer: core/org (no fs, no Electron, no React). No import from main: the key names are written here and
//   `journal.ts` assigns this record to `Record<KvKey, AreaId>`, so a new `KV_KEYS` item does not compile until it
//   has an area here.
// Why: one desk will later own some areas (Phase 3); the area of a row must be a fixed, reviewed answer.
// Covering test: test/levels-journal-areas.test.ts.

/** The areas, each with its Greek label for the screens. */
export const AREAS = {
  people: 'Προσωπικό',
  status: 'Καταστάσεις',
  duty: 'Υπηρεσίες',
  hkai: 'ΗΚΑΙ',
  assets: 'Οπλισμός και υλικό',
  notes: 'Σημειώσεις',
  settings: 'Ρυθμίσεις',
} as const;

/** The id of an area. */
export type AreaId = keyof typeof AREAS;

/** The tables of `data/ilh.db` that hold records (not `kv`, `audit`, `meta`, `journal`). */
export type JournalTable = 'person' | 'status' | 'request' | 'guard' | 'cap';

/** Area of each record table. `cap` = the duty abilities of a soldier (screen «Ποιος κάνει τι»), so «duty». */
export const AREA_OF_TABLE: Record<JournalTable, AreaId> = {
  person: 'people',
  status: 'status',
  request: 'status',
  guard: 'duty',
  cap: 'duty',
};

/**
 * Area of each `kv` key. The unclear ones:
 * - `baseline` (duties before the app, from the duty check): people, as the brief says (it belongs to a soldier's card).
 * - `printed` (when a paper was printed) and `hd` (Ημερήσια Διαταγή texts): hkai, the papers of the day.
 * - `cadreGrants`, `analyses`, `anaDefs`, `lastExpire`: settings (set on settings or analysis screens, never on a day screen).
 * - `cadreAbs`, `outNotes`, `backFix`, `outStay`, `imer`: status (they change who is away or out on a day).
 * - `cadreList`: people (the cadre members themselves); `cadreNoDuty`, `cadreDuties`, `cadreDutyOf`: duty.
 * - `gone`: people (a deleted person).
 * - `proposals` (L3.4): notes, like the notes of the office (a message between desks).
 * - `ordersOut`, `ordersIn` (L3.5a): notes too (messages between offices).
 */
export const AREA_OF_KV = {
  rules: 'settings',
  settings: 'settings',
  printed: 'hkai',
  baseline: 'people',
  hkaiManual: 'hkai',
  cadreList: 'people',
  cadreAbs: 'status',
  cadreGrants: 'settings',
  cadreNoDuty: 'duty',
  cadreDuties: 'duty',
  cadreDutyOf: 'duty',
  assets: 'assets',
  assetLog: 'assets',
  dutyLog: 'duty',
  nightTraining: 'duty',
  weaponLog: 'assets',
  dutyFix: 'duty',
  notes: 'notes',
  outNotes: 'status',
  imer: 'status',
  hd: 'hkai',
  dayPlan: 'duty',
  backFix: 'status',
  lastExpire: 'settings',
  gone: 'people',
  dutyOnce: 'duty',
  dutyHand: 'duty',
  outStay: 'status',
  analyses: 'settings',
  deskClash: 'notes',
  paperLog: 'notes',
  wishes: 'duty',
  apart: 'duty',
  tableViews: 'settings',
  anaDefs: 'settings',
  proposals: 'notes',
  ordersOut: 'notes',
  ordersIn: 'notes',
  ownFields: 'people', // L3.8: values of the cards
  roomPlans: 'people', // κατόψεις of the θάλαμοι
  weaponPlans: 'assets', // κατόψεις of the weapons room
} as const satisfies Record<string, AreaId>;

/** A `kv` key that has an area. */
export type KvAreaKey = keyof typeof AREA_OF_KV;
