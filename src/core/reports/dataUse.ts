// The list of the data of the records of the app, and where a form of «Έντυπα» can write each piece.
//
// Purpose: `STATE_DATA`, `PERSON_DATA`, `CADRE_DATA`, `STATUS_DATA`, `CADRE_ABS_DATA`, `CADRE_DUTY_DATA`, `ASSET_DATA`,
//   `ASSET_EVENT_DATA`, `WEAPON_MOVE_DATA`, `REQUEST_DATA`, `NOTE_DATA`, `MOVE_DATA`. Each type is `Record<keyof …>`, so the
//   COMPILER fails when a field is added and nobody decided what a form does with it.
// Does NOT: read data. The test checks that every column and field named here exists.
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: Michael: a form must be able to write all the data. A piece with no column yet says which step adds it; a piece
//   left out says why (core/analytics/registry.ts does the same for the sources of «Αναλύσεις»).
// Covering test: test/rec-data-use.test.ts.
import type { Asset, AssetEvent } from '../model/assets';
import type { Cadre, CadreAbs, CadreDuty } from '../model/cadreRecord';
import type { Move, Person } from '../model/person';
import type { Note, PersonRequest, WeaponMove } from '../model/records';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';

/**
 * Where a piece of data shows: `ana` = column ids (or thing keys) of the catalogue, which a form writes as `x:<id>`;
 * `form` = fields of `FIELDS` as `<kind>.<key>`. Or why it has no column: not yet (`later`, the step) or never (`skip`).
 */
export type DataUse = { ana?: string[]; form?: string[] } | { skip: string } | { later: string };
type Uses<T> = Record<keyof Required<T>, DataUse>;

const ana = (...ids: string[]): DataUse => ({ ana: ids });
const form = (...keys: string[]): DataUse => ({ form: keys });
const both = (ids: string[], keys: string[]): DataUse => ({ ana: ids, form: keys });
const skip = (why: string): DataUse => ({ skip: why });
const later = (step: string): DataUse => ({ later: step });
const ID = skip('record id');
const STEP3 = later('step 3');
const STEP4 = later('step 4');
const STEP5 = later('step 5');

export const STATE_DATA: Uses<AppState> = {
  people: ana('label'),
  gone: skip('deleted people: only names for old duties'),
  tableViews: skip('saved tables, not facts'),
  proposals: skip('messages between desks'),
  ordersOut: skip('orders to the offices below'),
  ordersIn: skip('what happened to the orders from above'),
  deskClash: skip('two desks changed one record: a question of this office'),
  ownFields: skip('joined to the soldier and cadre columns as `of:<id>` fields'),
  statuses: ana('status'),
  guards: ana('seat'),
  caps: STEP5,
  rules: skip('duty rules: settings'),
  settings: skip('settings'),
  printed: skip('which days were printed: bookkeeping'),
  baseline: skip('typed totals from before the app, with no day'),
  dutyHand: skip('month totals typed by hand, with no day'),
  hkaiManual: skip('numbers typed by hand for the ΗΚΑΙ of one day'),
  cadreList: ana('cadre'),
  cadreAbs: both(['cadre.days'], ['cadre.absent', 'cadre.areason']),
  cadreNoDuty: STEP4,
  cadreDuties: both(['cadre.duties'], ['cadre.cduty']),
  cadreDutyOf: ana('cadre.group'),
  assets: both(['weapon', 'vehicle'], ['weapon.weapon']),
  assetLog: STEP3,
  dutyOnce: skip('a counting choice, not a fact'),
  cadreGrants: STEP4,
  requests: STEP4,
  dutyLog: ana('pd.duty'),
  nightTraining: skip('a mark on a day that only moves an out ban'),
  weaponLog: both(['wmove'], ['wmove.weapon']),
  dutyFix: skip('hand corrections of armed times'),
  notes: STEP4,
  dayPlan: skip('the hours of one day: settings of that day'),
  backFix: STEP4,
  outStay: skip('who stays in of the automatic exit holders: already in the exits'),
  outNotes: skip('a remark on one exit of one day: on the paper of the exits'),
  imer: skip('cells typed by hand in the calendar only'),
  hd: skip('the daily orders as made'),
  lastExpire: skip('bookkeeping'),
  joined: skip('only in a joined state of offices, never stored'),
  roomPlans: ana('room', 'bed', 'locker', 'f.bed', 'f.locker'),
};

export const PERSON_DATA: Uses<Person> = {
  id: ID,
  rank: both(['f.rank'], ['people.rank', 'people.rank1']),
  origin: form('people.origin'),
  spec: both(['f.spec'], ['people.spec']),
  last: both(['label'], ['people.last', 'people.name']),
  first: both(['label'], ['people.first', 'people.name']),
  father: form('people.father'),
  asm: form('people.asm'),
  phone: both(['has.phone'], ['people.phone']),
  room: both(['f.room'], ['people.room']),
  si: both(['f.si'], ['people.si']),
  siCat: STEP5,
  post: both(['f.post'], ['people.post']),
  role: both(['f.role'], ['people.role']),
  essos: both(['f.esso'], ['people.essos']),
  sub: form('people.sub'),
  came: STEP5,
  attached: ana('f.attached'),
  active: ana('f.state'),
  notes: form('people.notes'),
  dn: form('people.dn'),
  weapon: both(['f.weapon'], ['people.weapon']),
  wtype: form('people.wtype'),
  rack: form('people.rack'),
  wpos: form('people.wpos'),
  monthMax: STEP5,
  dutyMax: STEP5,
  cid: skip('marks a cadre member in a duty seat'),
  offDays: STEP5,
  skips: STEP5,
  inOn: both(['f.in'], ['people.inOn']),
  outOn: STEP5,
  outAt: STEP5,
  outWhy: STEP5,
  outTo: STEP5,
  rankNext: skip('a rank decided for later: applied on its day'),
  moves: STEP4,
  serve: ana('f.serve'),
  enlist: STEP5,
  resident: STEP5,
  borderBefore: STEP5,
  leaveBefore: STEP5,
  overOk: STEP5,
  leaveSet: STEP5,
  dischargeFix: both(['f.disch'], ['people.dischDay']),
  added: skip('bookkeeping of the strength file'),
  iban: both(['has.iban'], ['people.iban']),
  amka: both(['has.amka'], ['people.amka']),
  afm: both(['has.afm'], ['people.afm']),
  religion: form('people.religion'),
  eid: both(['f.eid'], ['people.eid']),
  eke: form('people.ekeFrom', 'people.ekeTo'),
  deleted: skip('only on deleted people'),
  email: both(['has.email'], ['people.email']),
  relEmail: form('people.relEmail'),
  blood: both(['has.blood'], ['people.blood']),
  matro: form('people.matro'),
  resid: form('people.resid'),
  momPhone: form('people.momPhone'),
  dadPhone: form('people.dadPhone'),
};

export const CADRE_DATA: Uses<Cadre> = {
  id: ID,
  rank: both(['cadre.rank'], ['cadre.rank']),
  origin: both(['cadre.origin'], ['cadre.origin']),
  hk: STEP5,
  last: both(['label'], ['cadre.last']),
  first: both(['label'], ['cadre.first']),
  spec: form('cadre.spec'),
  am: form('cadre.am'),
  phone: form('cadre.phone'),
  role: both(['cadre.role'], ['cadre.role']),
  active: skip('the lists hold only those in the strength'),
  pos: skip('the order of the list'),
  monthMax: STEP5,
  pid: skip('the number of the duty seat'),
  weapon: STEP5,
  wtype: STEP5,
  rack: STEP5,
  wpos: STEP5,
  eid: form('cadre.cspec'),
  iban: form('cadre.iban'),
  amka: form('cadre.amka'),
  afm: form('cadre.afm'),
  religion: form('cadre.religion'),
  sex: both(['cadre.sex'], ['cadre.csex']),
  si: ana('cadre.si'),
  outOn: STEP5,
  outWhy: STEP5,
  outTo: STEP5,
  rankNext: skip('a rank decided for later: applied on its day'),
  sub: skip('only in a joined state of offices, never stored'),
  livesIn: ana('cadre.livesIn'),
};

export const STATUS_DATA: Uses<Status> = {
  id: ID,
  pid: ana('label'),
  type: both(['status.type'], ['status.stype']),
  from: both(['status.from'], ['status.from']),
  to: both(['status.to'], ['status.to']),
  kind: both(['status.kind'], ['status.stype']),
  note: form('status.note'),
  pending: skip('an old mark, not used now'),
  by: form('status.by'),
  reason: form('status.reason'),
  on: form('status.on'),
  byLvl: skip('only for a warning'),
  fit: skip('how the end of a penalty is counted'),
  open: ana('status.open'),
  fromTime: form('status.stype'),
  toTime: form('status.stype'),
  top: skip('which of two leaves the grids show'),
  leaveFrom: form('status.from'),
  req: ID,
  dest: form('status.stype'),
  free: STEP4,
  onDuty: STEP4,
  more: STEP4,
  minus: STEP4,
  hkCol: STEP4,
  noOut: STEP4,
  auto: skip('never stored'),
  days: form('status.days'),
};

export const CADRE_ABS_DATA: Uses<CadreAbs> = {
  id: ID,
  cid: ana('label'),
  kind: both(['cadre.state'], ['cadre.areason']),
  from: STEP4,
  to: form('cadre.aret'),
  note: STEP4,
  pun: STEP4,
  free: STEP4,
};

export const CADRE_DUTY_DATA: Uses<CadreDuty> = {
  id: ID,
  date: ana('cadre.last'),
  svc: form('cadre.cduty'),
  cid: ana('label'),
  auto: STEP4,
  why: STEP4,
  via: STEP4,
};

export const ASSET_DATA: Uses<Asset> = {
  id: ID,
  cat: ana('veh.cat'),
  type: ana('wpn.type', 'veh.type'),
  no: ana('label'),
  qty: STEP3,
  holder: ana('wpn.holder'),
  place: STEP3,
  rack: ana('wpn.rack'),
  wpos: STEP3,
  fileWord: skip('the word of the unit file, for its own formulas'),
  state: ana('wpn.state', 'veh.state'),
  why: STEP3,
  warOnly: STEP3,
  maint: ana('veh.next', 'veh.left'),
  extra: STEP3,
  acc: STEP3,
  accs: STEP3,
  note: STEP3,
  plate: ana('label'),
  driver: ana('veh.driver'),
  km: ana('veh.km'),
  kmOn: STEP3,
  gone: skip('removed items are in no list'),
};

export const ASSET_EVENT_DATA: Uses<AssetEvent> = {
  id: ID,
  aid: ID,
  date: STEP3,
  what: STEP3,
  text: STEP3,
  litres: STEP3,
  km: ana('veh.dist'),
};

export const WEAPON_MOVE_DATA: Uses<WeaponMove> = {
  id: ID,
  pid: ana('wmove.person'),
  weapon: both(['wmove.no'], ['wmove.weapon']),
  reason: both(['wmove.reason'], ['wmove.mreason']),
  outDay: both(['wmove.outDay'], ['wmove.mout']),
  outTime: both(['wmove.outTime'], ['wmove.mout']),
  inDay: both(['wmove.inDay'], ['wmove.min']),
  inTime: both(['wmove.inTime'], ['wmove.min']),
  inReason: form('wmove.minr'),
  note: form('wmove.mnote'),
};

export const REQUEST_DATA: Uses<PersonRequest> = {
  id: ID,
  pid: STEP4,
  date: STEP4,
  text: STEP4,
  leave: STEP4,
  decision: STEP4,
  decided: STEP4,
  sid: ID,
  old: STEP4,
};

export const NOTE_DATA: Uses<Note> = {
  id: ID,
  text: STEP4,
  at: STEP4,
  pids: STEP4,
  cids: STEP4,
  pid: STEP4,
  cid: STEP4,
  rem: STEP4,
  remAt: STEP4,
  star: STEP4,
  done: STEP4,
};

export const MOVE_DATA: Uses<Move> = {
  id: ID,
  dir: STEP4,
  why: STEP4,
  where: STEP4,
  on: STEP4,
  at: STEP4,
  back: STEP4,
  done: STEP4,
  of: STEP4,
  st: STEP4,
};
