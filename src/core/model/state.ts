// The whole application state (AppState) and its empty value.
//
// Purpose: `AppState`, `AuditEntry`, `Baseline`, `emptyState`, plus the two state-level helpers `hkLvOn` and
//   `markOldRequests`.
// Does NOT: load, save or change state (src/main/db.ts, core/commands) or hold the record types themselves.
// Owner layer: core/model (no fs, no Electron, no React).
// Why: AppState is the one shape that main, worker and renderer exchange; every field is a frozen data contract.
// Covering tests: test/rules.test.ts, test/requests-approve.test.ts, test/hkai.test.ts.
import type { DeskClash } from '../org/deskClash';
import type { PaperLogRec } from '../forms/paperLog';
import type { Apart, Wish } from './wish';
import type { JoinedInfo } from './joined';
import type { ISODate } from '../lib/dates';
import type { Proposal } from '../org/proposals';
import type { Order, OrderDone } from '../org/orders';
import type { SavedView } from './tableView';
import type { HdDoc } from './documents';
import type { BackFix, Caps, DayPlan, Guards, Rules } from './dutyRules';
import { DEFAULT_RULES } from './dutyRules';
import type { DutyKind } from './duty';
import type { HkaiManual } from './hkaiSettings';
import type { Asset, AssetEvent } from './assets';
import type { Cadre, CadreAbs, CadreDuty, CadreDutyPerson, CadreGrant, CadreNoDuty } from './cadreRecord';
import type { OwnField } from './ownField';
import type { RoomPlan } from './roomPlan';
import type { WeaponPlan } from './weaponPlan';
import type { Person } from './person';
import type { DutyFix, DutyLog, Note, PersonRequest, WeaponMove } from './records';
import type { Settings } from './settings';
import { DEFAULT_SETTINGS } from './settings';
import { hkOn } from './settingsAccess';
import type { Status } from './status';

/**
 * 3. ΑΔΕΙΕΣ per day (Michael, 24/10): what was set for the day (hkaiManual[d].lv), otherwise the default of section
 * «lv».
 */
export const hkLvOn = (s: Pick<AppState, 'settings' | 'hkaiManual'>, d: ISODate): boolean =>
  s.hkaiManual?.[d]?.lv ?? hkOn(s.settings, 'lv');
/** One line of the history («Ιστορικό»): what was done, when, which files it wrote, and whether it can be undone. */
export interface AuditEntry {
  id: number;
  at: string; // HH:MM
  day: ISODate;
  text: string;
  files: string[];
  source: 'app' | 'auto' | 'import' | 'excel';
  undoable: boolean;
  undone: boolean;
}

/** The whole state. Fields marked optional are missing in data saved by older versions. */
export interface AppState {
  people: Person[];
  // deleted people (kv «gone», core/people/personDelete.ts): only names for old duties and numbers never given again;
  // hidden everywhere else. Soldier: id = his number; cadre member: id = his negative seat number (cid = his record id)
  gone?: Person[];
  // saved views of the page «Αναλύσεις» (kv «tableViews», core/tableview/savedView.ts); an old database has none
  tableViews?: SavedView[];
  // changes one desk asks another desk to make (kv «proposals», core/org/proposals.ts); an old database has none
  proposals?: Proposal[];
  // L3.5a: orders the office above made for an office below (kv «ordersOut») and what this office did with the orders it got (kv «ordersIn»); an old database has none
  ordersOut?: Order[];
  ordersIn?: OrderDone[];
  // records two desks changed before they exchanged (kv «deskClash», core/org/deskClash.ts); an old database has none
  deskClash?: DeskClash[];
  // the papers each desk made or printed (kv «paperLog», core/forms/paperLog.ts); an office with no desks has none
  paperLog?: PaperLogRec[];
  // own fields of the soldier and cadre cards (kv «ownFields», core/people/ownFields.ts); an old database has none
  ownFields?: OwnField[];
  // κατόψεις of the θάλαμοι (kv «roomPlans», core/rooms/readPlans.ts); an old database has none
  roomPlans?: RoomPlan[];
  // κατόψεις of the weapons room (kv «weaponPlans», core/armory/readPlans.ts); an old database has none
  weaponPlans?: WeaponPlan[];
  // wishes for duties and «Όχι μαζί» (kv «wishes», «apart», core/duty/wishes.ts); an old database has none
  wishes?: Wish[];
  apart?: Apart[];
  statuses: Status[];
  guards: Guards;
  caps: Caps;
  rules: Rules;
  settings: Settings;
  printed: Record<ISODate, string>;
  baseline: Record<number, Baseline>; // duties before the app (without a date)
  // duties of a month written by hand (kv «dutyHand», core/duty/dutyHand.ts): per 'YYYY-MM', per person
  dutyHand: Record<string, Record<number, DutyHandRow>>;
  hkaiManual: Record<ISODate, HkaiManual>;
  cadreList: Cadre[]; // cadre with names (if empty, the «ΗΚΑΙ» takes the numbers of Settings)
  cadreAbs: CadreAbs[]; // cadre absences
  cadreNoDuty?: CadreNoDuty[]; // «Δεν θέλει υπηρεσία» (leave plan): NOT a status; kv «cadreNoDuty»
  cadreDuties?: CadreDuty[]; // duties of the cadre schedule (kv «cadreDuties», core/cadre/duty.ts): apart from the posts of the soldiers
  cadreDutyOf?: Record<string, CadreDutyPerson>; // per member (cid): group, limit, restrictions (kv «cadreDutyOf»); NOT in the Cadre record, so ΣΤΕΛΕΧΗ.xlsx stays the same
  assets?: Asset[]; // register of weapons, material and vehicles (kv «assets», core/assets): a person's weapon with no record shows as a virtual row
  assetLog?: AssetEvent[]; // history of the register (kv «assetLog»)
  // «Μετρά για 1» (kv «dutyOnce», core/duty/dutyOnce.ts): per day, the people with 2+ duties whose day counts ONE;
  // key: a soldier String(pid), a cadre member 'c:' + cadre.id. Without an answer every duty counts
  dutyOnce?: Record<ISODate, string[]>;
  cadreGrants?: CadreGrant[]; // extra leave, balance from last year and opening exemptions per member; kv «cadreGrants»
  requests: PersonRequest[]; // soldiers' requests («ΗΚΑΙ», 5. ΑΙΤΗΣΕΙΣ)
  dutyLog: DutyLog; // duties with a date but no post (from an Excel with a bare «Θ», «Μ», «Σ»)
  nightTraining: Record<ISODate, true>; // days with night training: they do not count in an out ban
  weaponLog: WeaponMove[]; // weapons out of and back into the rack (tab «Οπλισμός»)
  dutyFix: DutyFix[]; // hand corrections of the times of armed duties, with a reason (kv «dutyFix», shared/armed.ts)
  // notes of the office: general or for a soldier/cadre member, with an optional reminder (shared/notes.ts)
  notes: Note[];
  dayPlan?: Record<ISODate, DayPlan>; // change of times/training for one day, on top of the weekday (shared/returns.ts)
  backFix?: BackFix[]; // return corrections per person, with a reason (kv «backFix», shared/returns.ts)
  // «Μένει» of the automatic exit holders (kv «outStay», core/outs/autoOut.ts): per day, those who would go out by themselves and stay in
  outStay?: Record<ISODate, number[]>;
  // remark on an out/staying person that day: «ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)» (shared/weekend.ts)
  outNotes?: Record<ISODate, Record<number, string>>;
  // cells of the prevented calendar written by hand (shared/imer.ts): in the calendar only
  imer?: Record<ISODate, Record<number, string>>;
  hd?: Record<ISODate, HdDoc>; // «Ημερήσιες Διαταγές» that were made, as made (shared/hd.ts)
  lastExpire: ISODate | ''; // when expired items were last written to the history (for the days the app was closed)
  /** Only in the joined state of several offices («Όλη η Μονάδα»), never stored: core/model/joined.ts. */
  joined?: JoinedInfo;
}
/**
 * Once, on the first day the version with approval for all requests opens (db.ts): requests that are not leaves, have
 * no
 * decision and a date before today get old, so a list of old ones does not wake up. Leave requests always waited for an
 * answer: they do not change. Returns null when it already ran (settings.reqFrom is set).
 */
export function markOldRequests(s: AppState, today: ISODate): AppState | null {
  if (s.settings.reqFrom) return null;
  const requests = s.requests.map((r) =>
    !r.leave && !r.decision && !r.old && r.date < today ? { ...r, old: true } : r,
  );
  return { ...s, requests, settings: { ...s.settings, reqFrom: today } };
}
/** Previous duties per kind (+ how many on weekends/holidays), written by hand. */
export type Baseline = Partial<Record<DutyKind, number>> & { hol?: number };
/**
 * The duties of one month written by hand (@decision Michael 27/11, main #420): `n` = the TOTAL of the month per
 * fairness key (a kind, or «b:» + id of an own duty), `hol` = how many of them on weekends/holidays, `on` = the day it
 * was saved (what the app already has up to that day is not added again).
 */
export interface DutyHandRow {
  on: ISODate;
  n: Record<string, number>;
  hol?: number;
}
/** A new empty state with default rules and a deep copy of the default settings. */
export const emptyState = (): AppState => ({
  people: [],
  statuses: [],
  guards: {},
  caps: {},
  rules: { ...DEFAULT_RULES },
  settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  printed: {},
  baseline: {},
  dutyHand: {},
  hkaiManual: {},
  cadreList: [],
  cadreAbs: [],
  requests: [],
  notes: [],
  dutyLog: {},
  nightTraining: {},
  weaponLog: [],
  dutyFix: [],
  dayPlan: {},
  backFix: [],
  outNotes: {},
  imer: {},
  hd: {},
  lastExpire: '',
});
