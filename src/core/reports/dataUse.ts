// The list of the data of the records of the app, and where a form of «Έντυπα» can write each piece.
//
// Purpose: `STATE_DATA`, `PERSON_DATA`, `CADRE_DATA`, `STATUS_DATA`, `CADRE_ABS_DATA`, `CADRE_DUTY_DATA`, `ASSET_DATA`,
//   `ASSET_EVENT_DATA`, `WEAPON_MOVE_DATA`, `REQUEST_DATA`, `NOTE_DATA`, `MOVE_DATA`. Each type is `Record<keyof …>`, so the
//   COMPILER fails when a field is added and nobody decided what a form does with it.
// Does NOT: read data. The test checks that every column and field named here exists.
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: Michael: a form must be able to write all the data. A piece left out
//   says why (core/analytics/registry.ts does the same for the sources of «Αναλύσεις»).
// Covering test: test/rec-data-use.test.ts.
import type { Asset, AssetEvent } from '../model/assets';
import type { Cadre, CadreAbs, CadreDuty } from '../model/cadreRecord';
import type { Move, Person } from '../model/person';
import type { Note, PersonRequest, WeaponMove } from '../model/records';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';

/**
 * Where a piece of data shows: `ana` = column ids (or thing keys) of the catalogue, which a form writes as `x:<id>`;
 * `form` = fields of `FIELDS` as `<kind>.<key>`. Or why it has no column: not yet (`later`, who adds it) or never (`skip`).
 */
export type DataUse = { ana?: string[]; form?: string[] } | { skip: string } | { later: string };
type Uses<T> = Record<keyof Required<T>, DataUse>;

const ana = (...ids: string[]): DataUse => ({ ana: ids });
const form = (...keys: string[]): DataUse => ({ form: keys });
const both = (ids: string[], keys: string[]): DataUse => ({ ana: ids, form: keys });
const skip = (why: string): DataUse => ({ skip: why });
const ID = skip('record id');

export const STATE_DATA: Uses<AppState> = {
  people: ana('label'),
  gone: skip('deleted people: only names for old duties'),
  tableViews: skip('saved tables, not facts'),
  proposals: skip('messages between desks'),
  ordersOut: skip('orders to the offices below'),
  ordersIn: skip('what happened to the orders from above'),
  weaponPlans: ana('place'),
  wishes: skip('private: only on their own screens'),
  apart: skip('private: only on their own screens'),
  deskClash: skip('two desks changed one record: a question of this office'),
  paperLog: skip('which desk made or printed a paper: a note between desks'),
  ownFields: skip('joined to the soldier and cadre columns as `of:<id>` fields'),
  statuses: ana('status'),
  guards: ana('seat'),
  caps: ana('f.noduty', 'f.nocaps', 'f.nocapsn'),
  rules: skip('duty rules: settings'),
  settings: skip('settings'),
  printed: skip('which days were printed: bookkeeping'),
  baseline: skip('typed totals from before the app, with no day'),
  dutyHand: skip('month totals typed by hand, with no day'),
  hkaiManual: skip('numbers typed by hand for the ΗΚΑΙ of one day'),
  cadreList: ana('cadre'),
  cadreAbs: both(['cadre.days'], ['cadre.absent', 'cadre.areason']),
  cadreNoDuty: ana('cabs.group'),
  cadreDuties: both(['cadre.duties'], ['cadre.cduty']),
  cadreDutyOf: ana('cadre.group'),
  assets: both(['weapon', 'vehicle'], ['weapon.weapon']),
  assetLog: ana('aev'),
  dutyOnce: skip('a counting choice, not a fact'),
  cadreGrants: ana('cadre.qent:ka', 'cadre.qleft:ka', 'cadre.apal'),
  requests: ana('req'),
  dutyLog: ana('pd.duty'),
  nightTraining: skip('a mark on a day that only moves an out ban'),
  weaponLog: both(['wmove'], ['wmove.weapon']),
  dutyFix: skip('hand corrections of armed times'),
  notes: ana('note'),
  dayPlan: skip('the hours of one day: settings of that day'),
  backFix: skip('a hand correction of one return: only for the list of returns'),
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
  asm: both(['has.asm'], ['people.asm']),
  phone: both(['has.phone'], ['people.phone']),
  room: both(['f.room'], ['people.room']),
  si: both(['f.si'], ['people.si']),
  siCat: ana('f.sicat'),
  post: both(['f.post'], ['people.post']),
  role: both(['f.role'], ['people.role']),
  essos: both(['f.esso'], ['people.essos']),
  sub: form('people.sub'),
  came: ana('f.came'),
  attached: ana('f.attached'),
  active: ana('f.state'),
  notes: form('people.notes'),
  dn: form('people.dn'),
  weapon: both(['f.weapon'], ['people.weapon']),
  wtype: both(['f.wtype'], ['people.wtype']),
  rack: both(['f.rack'], ['people.rack']),
  wpos: both(['f.wpos'], ['people.wpos']),
  monthMax: ana('f.monthmax'),
  dutyMax: ana('pd.max'),
  cid: skip('marks a cadre member in a duty seat'),
  offDays: ana('f.offdays'),
  skips: ana('f.skip', 'f.skipwhy'),
  inOn: both(['f.in'], ['people.inOn']),
  outOn: ana('f.outOn'),
  outAt: ana('f.outHour'),
  outWhy: ana('f.outWhy'),
  outTo: ana('f.outTo'),
  rankNext: skip('a rank decided for later: applied on its day'),
  rankWas: skip('the rank before a planned one: only the papers of earlier days'),
  moves: ana('smove'),
  serve: ana('f.serve'),
  enlist: ana('f.enlist'),
  resident: ana('f.resident'),
  borderBefore: ana('f.bbefore', 'lv.bmonths'),
  leaveBefore: ana('lu:t:HON'),
  overOk: ana('f.over'),
  leaveSet: ana('f.leaveset'),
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
  relEmail: both(['has.relEmail'], ['people.relEmail']),
  blood: both(['has.blood'], ['people.blood']),
  matro: form('people.matro'),
  resid: form('people.resid'),
  momPhone: both(['has.momPhone'], ['people.momPhone']),
  dadPhone: both(['has.dadPhone'], ['people.dadPhone']),
};

export const CADRE_DATA: Uses<Cadre> = {
  id: ID,
  rank: both(['cadre.rank'], ['cadre.rank']),
  origin: both(['cadre.origin'], ['cadre.origin']),
  hk: ana('cadre.hk'),
  last: both(['label'], ['cadre.last']),
  first: both(['label'], ['cadre.first']),
  spec: both(['cadre.spec'], ['cadre.spec']),
  am: both(['cadre.has.am'], ['cadre.am']),
  phone: both(['cadre.has.phone'], ['cadre.phone']),
  role: both(['cadre.role'], ['cadre.role']),
  active: skip('the lists hold only those in the strength'),
  pos: skip('the order of the list'),
  monthMax: ana('cadre.monthmax'),
  pid: skip('the number of the duty seat'),
  weapon: ana('cadre.weapon'),
  wtype: ana('cadre.wtype'),
  rack: ana('cadre.rack'),
  wpos: ana('cadre.wpos'),
  eid: both(['cadre.eid'], ['cadre.cspec']),
  iban: both(['cadre.has.iban'], ['cadre.iban']),
  amka: both(['cadre.has.amka'], ['cadre.amka']),
  afm: both(['cadre.has.afm'], ['cadre.afm']),
  religion: both(['cadre.religion'], ['cadre.religion']),
  sex: both(['cadre.sex'], ['cadre.csex']),
  si: ana('cadre.si'),
  outOn: ana('cadre.outon'),
  outWhy: ana('cadre.outwhy'),
  outTo: ana('cadre.outto'),
  rankNext: ana('cadre.ranknext', 'cadre.ranknextfrom'),
  rankWas: skip('the rank before a planned one: only the papers of earlier days'),
  outs: skip('earlier departures: only who was in the strength on a past day'),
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
  free: ana('status.free'),
  onDuty: ana('status.onDuty'),
  more: skip('days a decision allows still: only for a warning'),
  minus: skip('how the record counts: the state columns of the day follow it'),
  hkCol: skip('how the record counts: the ΗΚΑΙ columns of the day follow it'),
  noOut: skip('a duty rule of the record'),
  auto: skip('never stored'),
  days: form('status.days'),
};

export const CADRE_ABS_DATA: Uses<CadreAbs> = {
  id: ID,
  cid: ana('label'),
  kind: both(['cadre.state'], ['cadre.areason']),
  from: ana('cabs.from'),
  to: form('cadre.aret'),
  note: ana('cabs.note'),
  pun: ana('cabs.pun', 'cabs.by', 'cabs.level', 'cabs.reason', 'cabs.on'),
  free: ana('cabs.free'),
};

export const CADRE_DUTY_DATA: Uses<CadreDuty> = {
  id: ID,
  date: ana('cadre.last'),
  svc: form('cadre.cduty'),
  cid: ana('label'),
  auto: ana('cduty.auto'),
  why: ana('cduty.why'),
  via: skip('link to the seat of the same duty'),
};

/** A column that the register things share: one id for each thing. */
const every = (key: string): DataUse => ana('wpn.' + key, 'mat.' + key);

export const ASSET_DATA: Uses<Asset> = {
  id: ID,
  cat: ana('wpn.cat', 'mat.cat', 'veh.cat'),
  type: ana('wpn.type', 'mat.type', 'veh.type'),
  no: ana('label', 'mat.no', 'veh.no'),
  qty: every('qty'),
  holder: ana('wpn.holder', 'wpn.holderKind', 'mat.holder', 'mat.holderKind', 'veh.holder', 'veh.holderKind'),
  place: ana('wpn.place', 'mat.place', 'veh.place'),
  rack: ana('wpn.rack', 'mat.rack'),
  wpos: ana('wpn.wpos', 'mat.wpos', 'place.no'),
  fileWord: skip('the word of the unit file, for its own formulas'),
  state: ana('wpn.state', 'mat.state', 'veh.state', 'veh.status'),
  why: ana('wpn.why', 'mat.why', 'veh.why'),
  warOnly: every('war'),
  maint: ana('wpn.lastMaint', 'wpn.nextMaint', 'mat.left', 'mat.overdue', 'veh.next', 'veh.lastKm', 'veh.nextKm'),
  extra: ana('wpn.x.ΑΡΙΘΜΟΣ ΚΑΝΗΣ'),
  acc: ana('wpn.accs', 'mat.accs', 'veh.accs'),
  accs: ana('wpn.accs', 'mat.accs', 'veh.accs'),
  note: ana('wpn.note', 'mat.note', 'veh.note'),
  plate: ana('label'),
  driver: ana('veh.driver', 'veh.who'),
  km: ana('veh.km'),
  kmOn: ana('veh.kmOn'),
  gone: skip('removed items are in no list'),
};

export const ASSET_EVENT_DATA: Uses<AssetEvent> = {
  id: ID,
  aid: ID,
  date: ana('aev.day'),
  what: ana('aev.what'),
  text: ana('aev.text'),
  litres: ana('aev.litres', 'veh.litres'),
  km: ana('aev.km', 'aev.kmsince', 'veh.dist'),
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
  inReason: both(['wmove.inReason'], ['wmove.minr']),
  note: both(['wmove.note'], ['wmove.mnote']),
};

export const REQUEST_DATA: Uses<PersonRequest> = {
  id: ID,
  pid: ana('label'),
  date: ana('req.day'),
  text: ana('req.text'),
  leave: ana('req.leave', 'req.from', 'req.to', 'req.days', 'req.dest'),
  decision: ana('req.answer'),
  decided: ana('req.decided'),
  sid: ID,
  old: ana('req.answer'),
};

export const NOTE_DATA: Uses<Note> = {
  id: ID,
  text: ana('note.text'),
  at: ana('note.at'),
  pids: ana('note.who'),
  cids: ana('note.who'),
  pid: ana('note.who'),
  cid: ana('note.who'),
  rem: ana('note.rem'),
  remAt: ana('note.remAt'),
  star: ana('note.star'),
  done: ana('note.done', 'note.open'),
};

export const MOVE_DATA: Uses<Move> = {
  id: ID,
  dir: ana('smove.side'),
  why: ana('smove.what'),
  where: ana('smove.where'),
  on: ana('smove.from'),
  at: ana('smove.hour'),
  back: ana('smove.back'),
  done: ana('smove.planned'),
  of: skip('link to the move it returns from'),
  st: skip('link to the status it made'),
};
