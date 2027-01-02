// The key-value part of the database: which state fields live in table `kv`, and which of them are diffed per entry.
//
// Purpose: `KV_KEYS` (the fields stored as one row each), `KV_ENTRIES` (how big fields are split for undo) and
//   `entriesOf` (a field as a map of entries).
// Does NOT: read or write the database, or build patches (store.ts and patch.ts).
// Owner layer: main (architecture), `shared/db`.
// Why: FROZEN data contract (CLAUDE.md hard rule 3). The key names are the rows of `kv` in `data/ilh.db`, and the
//   `obj`/`ids` kinds decide the shape of `kvd` in stored undo patches, so actions of the previous version must stay
//   undoable. Moved from src/main/db.ts with the text byte for byte.
// Covering test: test/db.test.ts.

/** The state fields stored in table `kv`, one row per key. */
export const KV_KEYS = [
  'rules',
  'settings',
  'printed',
  'baseline',
  'hkaiManual',
  'cadreList',
  'cadreAbs',
  'cadreGrants',
  'cadreNoDuty',
  'cadreDuties',
  'cadreDutyOf',
  'assets',
  'assetLog',
  'dutyLog',
  'nightTraining',
  'weaponLog',
  'dutyFix',
  'notes',
  'outNotes',
  'imer',
  'hd',
  'dayPlan',
  'backFix',
  'lastExpire',
  'gone',
  'dutyOnce',
  'dutyHand',
  'outStay',
  'analyses',
  'anaDefs',
  'proposals',
  'ordersOut',
  'ordersIn',
  'ownFields',
  'tableViews',
  'roomPlans',
  'deskClash',
  'paperLog',
  'weaponPlans',
  'wishes',
  'apart',
] as const;

/**
 * Rows of the removed old «Αναλύσεις» page. Frozen data (hard rule 3): the app does not load them into the state, and never
 * deletes or rewrites them. Only the undo of an action of an older version (`revertRetired`) and a row that arrives from an
 * older desk write them.
 */
export const RETIRED_KV = ['analyses', 'anaDefs'] as const;
export const isRetiredKv = (k: string): k is (typeof RETIRED_KV)[number] => (RETIRED_KV as readonly string[]).includes(k);
/** The `KV_KEYS` that are fields of the state: what a commit compares and writes. */
export const STATE_KV = KV_KEYS.filter(
  (k): k is Exclude<(typeof KV_KEYS)[number], (typeof RETIRED_KV)[number]> => !isRetiredKv(k),
);

/**
 * Values that grow every day: undo keeps only what changed (one day of the ΗΚΑΙ, one absence), not the whole value.
 * obj: an object keyed by date; ids: a list of records with an id.
 * dutyLog: duties without a seat per day (from Excel), nightTraining: days with night training, dayPlan: the hours
 * of a day, backFix: return corrections, dutyOnce: days with 2 duties that count as one, dutyHand: months with duties written by hand. The old version of the app
 * simply does not read these.
 */
export const KV_ENTRIES: Partial<Record<string, 'obj' | 'ids'>> = {
  hkaiManual: 'obj',
  printed: 'obj',
  cadreAbs: 'ids',
  cadreGrants: 'ids',
  cadreNoDuty: 'ids',
  cadreDuties: 'ids',
  cadreDutyOf: 'obj',
  assets: 'ids',
  assetLog: 'ids',
  dutyLog: 'obj',
  nightTraining: 'obj',
  weaponLog: 'ids',
  dutyFix: 'ids',
  notes: 'ids',
  outNotes: 'obj',
  imer: 'obj',
  hd: 'obj',
  dayPlan: 'obj',
  backFix: 'ids',
  gone: 'ids', // deleted people (main #429): one entry per person, so undo keeps only the one added
  dutyOnce: 'obj',
  dutyHand: 'obj',
  analyses: 'ids', // retired (`RETIRED_KV`): one entry per analysis of the old page
  anaDefs: 'ids', // retired (`RETIRED_KV`): one entry per definition of the old page
  proposals: 'ids', // proposals between desks (core/org/proposals.ts): one entry per proposal, so undo keeps only the one changed
  ordersOut: 'ids', // orders to the offices below (core/org/orders.ts): one entry per order, so undo keeps only the one changed
  ordersIn: 'ids', // what this office did with the orders from above (core/org/orders.ts)
  ownFields: 'ids', // own fields of the cards (core/people/ownFields.ts): one entry per field with its values, so a value change journals ONE row
  deskClash: 'ids', // clashes of two desks (core/org/deskClash.ts): one entry per clash, so «Εντάξει» travels alone
  paperLog: 'ids', // the papers each desk made or printed (core/forms/paperLog.ts): one entry per desk, kind and day
  tableViews: 'ids', // saved views of the table page (core/tableview/savedView.ts): one entry per view, so undo keeps only the one changed
  roomPlans: 'ids', // κατόψεις of the θάλαμοι (core/rooms/readPlans.ts): one entry per θάλαμος
  weaponPlans: 'ids', // κατόψεις of the weapons room (core/armory/readPlans.ts): one entry per room
  wishes: 'ids', // wishes for duties (core/duty/wishes.ts): one entry per wish
  apart: 'ids', // «Όχι μαζί» pairs (core/duty/wishes.ts): one entry per pair
  outStay: 'obj', // «Μένει» of the automatic exit holders (core/outs/autoOut.ts): per day, so undo keeps only the day that changed
};

/** One `KV_ENTRIES` field as a map from entry key (date or id) to entry. A missing value gives an empty map. */
export const entriesOf = (k: string, v: unknown): Map<string, unknown> =>
  KV_ENTRIES[k] === 'ids'
    ? new Map(((v as { id: string }[]) || []).map((x) => [x.id, x]))
    : new Map(Object.entries((v as Record<string, unknown>) || {}));
