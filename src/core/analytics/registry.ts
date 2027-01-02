// The list of ALL the data the app has, and what «Αναλύσεις» does with each piece.
//
// Purpose: `STATE_USE` (every field of `AppState`), `PERSON_USE` (every field of `Person`), `TABLE_USE` (every table
//   of the database). The types are `Record<keyof …>`, so the COMPILER fails when a field is added and nobody decided
//   what «Αναλύσεις» does with it.
// Does NOT: read data. The tests read these lists: every `KV_KEYS` entry is a `STATE_USE` key, every table of the
//   schema is in `TABLE_USE`, every `PERSON_USE` group/date/num has a field with that `src` in `PERSON_FIELDS`.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: Michael 15/12: «Αναλύσεις» must use ALL the data the app has. A skip carries its reason in English, so
//   a missing piece is a decision written down, not a forgotten field.
// Covering test: test/analytics-registry.test.ts.
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { SourceId } from './types';

/** A decision not to use a piece of data (the reason is in English). */
export interface Skip {
  skip: string;
}
/** A decision to use it later, in another PR. */
export interface Later {
  later: string;
}
/** What happens to a field of the state: it is a source, or part of one, or it is left out for a reason. */
export type Use = SourceId | Skip | Later;

/** Every field of `AppState`: the source that reads it, or why not. */
export const STATE_USE: Record<keyof AppState, Use> = {
  people: 'people',
  tableViews: { skip: 'saved tables, not facts' },
  proposals: { skip: 'messages between desks (L3.4), not facts about people' },
  deskClash: { skip: 'records two desks changed (desk exchange), not facts about people' },
  paperLog: { skip: 'which desk made or printed a paper, not facts about people' },
  ordersOut: { skip: 'orders to the offices below (L3.5a): messages, not facts about people' },
  roomPlans: 'people', // beds and φοριαμοί of the people; no field reads them yet (a later step of the θάλαμοι)
  weaponPlans: { skip: 'the drawing of the weapons room: no facts about people' },
  wishes: { skip: 'private wishes of a soldier: only on their own screens' },
  apart: { skip: 'private: only on their own screens' },
  ownFields: 'people', // L3.8: own fields of the cards ARE facts about people: joined to every source as `of:<id>` person fields
  ordersIn: { skip: 'what happened to the orders from above (L3.5a): messages, not facts about people' },
  gone: { skip: 'deleted people: only names for old duties, hidden everywhere else' },
  statuses: 'status',
  guards: 'duties',
  caps: 'caps',
  rules: { skip: 'duty rules: settings, not facts' },
  settings: { skip: 'settings: the way things are counted, not facts' },
  printed: 'papers',
  baseline: { skip: 'duties before the app, typed totals with no day' },
  dutyHand: { skip: 'month totals typed by hand, with no day' },
  hkaiManual: 'hkai',
  cadreList: 'cadre',
  cadreAbs: 'cadreAbs',
  cadreNoDuty: 'cadreAbs',
  cadreDuties: 'cadreDuties',
  cadreDutyOf: 'cadreDuties',
  assets: 'assets',
  assetLog: 'assetEvents',
  dutyOnce: { skip: 'a counting choice (counts as one), not a fact' },
  cadreGrants: { later: 'leave balance of the cadre (L25.x)' },
  requests: 'requests',
  joined: { skip: 'the offices of a joined state: how to count them, never stored' },
  dutyLog: 'duties',
  nightTraining: 'hkai',
  weaponLog: 'weaponMoves',
  dutyFix: { skip: 'hand corrections of armed times with a free-text reason' },
  notes: 'notes',
  dayPlan: 'hkai',
  backFix: { skip: 'return corrections with a free-text reason' },
  outStay: { skip: 'virtual stays of the automatic exit holders: calculated, never saved facts' },
  outNotes: { skip: 'free-text remarks on an exit' },
  imer: { skip: 'cells of the prevented calendar written by hand' },
  hd: 'papers',
  lastExpire: { skip: 'bookkeeping of the history' },
};

/** What «Αναλύσεις» does with a field of a soldier. */
export type PersonUse = 'group' | 'date' | 'num' | 'drill' | Skip;
/**
 * Every field of `Person`: `group` = a field to split by (`cat` or `bool`), `date` and `num` = a date or a number,
 * `drill` = shown only in the list of people behind a number (never a group or a measure), else the reason it is left out.
 */
export const PERSON_USE: Record<keyof Required<Person>, PersonUse> = {
  id: 'drill',
  rank: 'group',
  origin: 'group',
  spec: 'group',
  last: 'drill',
  first: 'drill',
  father: 'drill',
  asm: 'drill',
  phone: { skip: 'personal number' },
  room: 'group',
  si: 'group',
  siCat: 'group',
  post: 'group',
  role: 'group',
  essos: 'group',
  sub: 'group',
  came: 'group',
  attached: 'group',
  active: 'group',
  notes: { skip: 'free text' },
  dn: 'group',
  weapon: 'group',
  wtype: 'group',
  rack: 'group',
  wpos: 'group',
  monthMax: 'num',
  dutyMax: 'num',
  cid: 'group',
  offDays: 'num',
  skips: 'num',
  inOn: 'date',
  outOn: 'date',
  outAt: { skip: 'time of day with no group value' },
  outWhy: 'group',
  outTo: 'group',
  rankNext: { skip: 'ένας βαθμός που θα ισχύσει αργότερα· μετρά το rank' },
  rankWas: { skip: 'ο βαθμός πριν από τον νέο, για χαρτιά παλιότερων ημερών· μετρά το rank' },
  moves: 'num',
  serve: 'group',
  enlist: 'drill',
  resident: 'drill',
  borderBefore: 'drill',
  leaveBefore: { skip: 'a record of days per leave key, not one value' },
  overOk: { skip: 'a permission with a free-text reason' },
  leaveSet: { skip: 'which leave rules he follows; the rank and the origin group him' },
  dischargeFix: { skip: 'a hand correction with a free-text reason' },
  added: 'group',
  iban: { skip: 'personal number' },
  amka: { skip: 'personal number' },
  afm: { skip: 'personal number' },
  religion: 'group',
  eid: 'group',
  eke: 'group',
  deleted: { skip: 'only in the deleted people, which «Αναλύσεις» does not read' },
  email: { skip: 'personal address' },
  relEmail: { skip: 'personal address' },
  blood: { skip: 'health data' },
  matro: { skip: 'personal data' },
  resid: { skip: 'personal address' },
  momPhone: { skip: 'personal phone' },
  dadPhone: { skip: 'personal phone' },
};
/** What happens to a table of `data/ilh.db` (the names are the tables of `schema.ts`). */
export const TABLE_USE: Record<'person' | 'status' | 'guard' | 'cap' | 'kv' | 'audit' | 'request' | 'journal', Use> = {
  person: 'people',
  status: 'status',
  guard: 'duties',
  cap: 'caps',
  kv: { skip: 'every row is a field of the state: see STATE_USE (the test checks every KV_KEYS entry)' },
  audit: { later: 'main side, counts only: the history is not in AppState' },
  request: 'requests',
  journal: { skip: 'the change list of the office levels (L2.5): it repeats the other tables and is not part of the state' },
};
