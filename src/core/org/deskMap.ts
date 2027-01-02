// Which desk may change what (L3.2, pure): the area of every table, `kv` key and settings key, and the guard rule.
//
// Purpose: `TABLE_DESK`, `KV_DESK`, `SETTINGS_DESK` (the DESK area of each record table, `kv` key and `Settings` key, or
//   `'any'` = every desk may write it), `areasChanged` (the areas a change from one state to another touches),
//   `areasOfPatch` (the same for the undo patch of an action), `deskRefusal` («Αυτό το αλλάζει το 3ο Γραφείο.»),
//   `ownsAll` / `ownsArea`.
// Does NOT: read or write the database, call the Store, decide which jobs or IPC methods write (main/app/deskGuard.ts and
//   main/ipc/deskAreas.ts do) or change `journalAreas.ts`: that table is the label of a journal row (7 areas); this one is
//   the finer table of the desks (7 desk areas, `settings` split per key).
// Owner layer: core/org (no fs, no Electron, no React). The three tables are `Record<…>` over the key lists (`journal.ts`
//   keeps `KV_KEYS` equal to `KvAreaKey`, a type check here keeps `Settings` equal), so a new table, `kv` key or settings key
//   does not compile until someone decides its area.
// Why: card 2 of Phase 3 = one owner desk for each area, the others read only. A desk that does not own an area must not
//   write it, or two desks would change the same rows (L3.3 brings the changes of the owner).
// Decisions (unclear keys): see the comments in the tables. `notes` ids are `'n' + randomUUID()`, so two desks never make the
//   same id: notes are `'any'`.
// Covering test: test/levels-desk-map.test.ts.
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';
import { DESK_AREAS, MAIN_DESK, desksOf, ownerOf, selfDesk } from './desks';
import { deskNoun } from './officeWord';
import type { KvAreaKey, JournalTable } from './journalAreas';
import type { DeskArea, OrgFile } from './types';

/**
 * The area a record or key belongs to, or `'any'` (every desk may write it and it travels: notes, analyses, `lastExpire`), or
 * `'local'` (every desk may write it, but it is per PC and NEVER travels between desks: L3.3a).
 */
export type DeskAreaOrAny = DeskArea | 'any' | 'local';

/** True for `'any'` and `'local'`: no desk owns it, so the guard lets every desk write it. */
export const isFree = (a: DeskAreaOrAny | 'keys'): a is 'any' | 'local' => a === 'any' || a === 'local';

/** Area of each record table. `cap` = the duty abilities of a soldier (screen «Ποιος κάνει τι»). */
export const TABLE_DESK: Record<JournalTable, DeskAreaOrAny> = {
  person: 'people',
  status: 'status',
  request: 'status',
  guard: 'duty',
  cap: 'duty',
};

/**
 * Area of each `kv` key; `'keys'` = the value is the settings record, judged per key (`SETTINGS_DESK`).
 * Unclear ones: `printed` is a mark of the work of this PC (a paper was printed): `'local'` (never travels, L3.3a). `lastExpire`
 * (a day was checked): `'any'`.
 * `analyses`, `anaDefs`: `'any'` until L3.9 gives each desk its own entries. `notes`: `'any'` (ids are random). `proposals` (L3.4): `'any'`, every desk writes its own proposals and answers. `cadreGrants`
 * (extra leave and balance of a cadre member): status, it changes how many days he may be away. `baseline` (duties before
 * the app): people, it is part of a soldier's card. `gone`, `cadreList`: people. `hd`, `hkaiManual`: hkai.
 */
export const KV_DESK: Record<KvAreaKey, DeskAreaOrAny | 'keys'> = {
  rules: 'duty',
  settings: 'keys',
  printed: 'local',
  baseline: 'people',
  hkaiManual: 'hkai',
  cadreList: 'people',
  cadreAbs: 'status',
  cadreGrants: 'status',
  cadreNoDuty: 'duty',
  cadreDuties: 'duty',
  cadreDutyOf: 'duty',
  assets: 'assets',
  assetLog: 'assets',
  dutyLog: 'duty',
  nightTraining: 'duty',
  weaponLog: 'assets',
  dutyFix: 'duty',
  notes: 'any',
  outNotes: 'status',
  imer: 'status',
  hd: 'hkai',
  dayPlan: 'duty',
  backFix: 'status',
  lastExpire: 'any',
  gone: 'people',
  dutyOnce: 'duty',
  dutyHand: 'duty',
  outStay: 'status',
  analyses: 'any',
  tableViews: 'any',
  deskClash: 'any',
  paperLog: 'any',
  wishes: 'duty',
  apart: 'duty',
  anaDefs: 'any',
  proposals: 'any',
  ordersOut: 'any', // L3.5a: any desk of the office above may order; the rows travel like the other free rows
  ordersIn: 'any', // L3.5a: the line of what happened to an order, seen by every desk of the office below
  ownFields: 'any', // L3.8: each entry is owned by the desk that made it (its `desk`), checked by `ownFieldRefusal` in main/app/deskGuard.ts
  roomPlans: 'people', // κατόψεις: the desk that has the soldiers changes the θάλαμοι
  weaponPlans: 'assets', // κατόψεις of the weapons room: the desk that has the weapons
};

/**
 * Area of each settings key (where the user changes it). Unclear ones:
 * - `'local'` = per PC (never travels between desks, L3.3a): `tz`, `clockFix` (this PC's clock), `hide` (view only), `rev`, `reqFrom`, `baselineReviewed`,
 *   `setupDone` (marks of a migration or of the first start), `outputDir`, `newDirs`, `sources`, `forms`, `tplProfiles`,
 *   `hdTpl` (folders and files of THIS PC; main writes them from its own dialogs and moves them after an Excel change).
 * - `cadre` (cadre per rank for the ΗΚΑΙ): hkai. `imer` (title and codes of the prevented calendar): status.
 * - `cadreLeave`, `endDays`: status (leave and end days). `measures` (own measures of the cadre): people.
 * - `centreToo`, `guests` (PD.2a, the guest ΕΣΣΟ): people. `mode`, `unitSpen`: forms (the way the whole unit works, with the unit's name). `autoOut`: status (who goes out).
 * - `capsOnly`: forms (a typing rule saved with the data). `views` (saved lists in «Προσωπικό»), `lists`, `rooms`,
 *   `essos`, `essoMonth`: people. `assets`: assets. `cellMaps`, `reports`, `reportTpls`: forms (maps of other units' papers).
 * - `outsFmt`, `outsSig2`, `outsSigs2`, `hdLeft`, `heads`, `headUse`, `sigs`, `layout`, `xl`, `fileNames`, `brand`,
 *   `signers`, `unit`, `unitName`, `unitKind`, `place`, `unitSaved`: forms. `outsAdik`: status (group of an absence).
 * - `checkCols`: forms. `dutyCodeAliases`, `unitCodes`, `unitOut`: duty (they read and write the duty check files).
 */
export const SETTINGS_DESK: Record<keyof Settings, DeskAreaOrAny> = {
  assets: 'assets',
  cadreDuty: 'duty',
  cadreWho: 'duty',
  cadreLeave: 'status',
  cadreLeaveRules: 'people',
  checkCols: 'forms',
  fileNames: 'forms',
  unit: 'forms',
  unitName: 'forms',
  unitSaved: 'forms',
  setupDone: 'local',
  centreToo: 'people', // PD.2a: with `guests` it says whose soldier is a guest
  guests: 'people',
  essoApart: 'people',
  leaveRules: 'people', // G1: the leave rules, ΤΑΠ border and discharge settings decide who may be given what
  leaveCommon: 'people',
  leaveSets: 'people',
  punLevels: 'people',
  border: 'people',
  tapRemind: 'people',
  jailFree: 'people',
  awayLimits: 'people',
  newServe: 'people',
  notService: 'people', // PD.2c2: the same area as `guests`
  unitKind: 'forms',
  place: 'forms',
  tz: 'local',
  clockFix: 'local',
  blocks: 'duty',
  blocksSpen: 'duty',
  phasesOff: 'duty',
  phases: 'duty',
  phase: 'duty',
  holidays: 'duty',
  holidaysOff: 'duty',
  holidaysYearly: 'duty',
  cadre: 'hkai',
  signers: 'forms',
  hdTpl: 'local',
  imer: 'status',
  sigs: 'forms',
  layout: 'forms',
  outputDir: 'local',
  fixed: 'duty',
  fixedNoWk: 'duty',
  rev: 'local',
  views: 'people',
  sources: 'local',
  forms: 'local',
  svcGeneral: 'local',
  svcFrom: 'local',
  newDirs: 'local',
  dutyCodeAliases: 'duty',
  unitCodes: 'duty',
  unitOut: 'duty',
  reqFrom: 'local',
  hide: 'local',
  baselineReviewed: 'local',
  lists: 'people',
  hkai: 'hkai',
  hkaiOwn: 'hkai',
  rooms: 'people',
  roomBeds: 'people',
  brand: 'forms',
  reportTpls: 'forms',
  reports: 'forms',
  mode: 'forms',
  unitSpen: 'forms',
  essos: 'people',
  essoMonth: 'people',
  dutyStart: 'duty',
  autoOut: 'status',
  capsOnly: 'forms',
  endDays: 'status',
  measures: 'people',
  rankAsk: 'people',
  outsFmt: 'forms',
  outsSig2: 'forms',
  outsAdik: 'status',
  outsSigs2: 'forms',
  hdLeft: 'forms',
  heads: 'forms',
  headUse: 'forms',
  tplProfiles: 'local',
  todayViews: 'local',
  todayPage: 'local',
  cellMaps: 'forms',
  xl: 'forms',
};

/** The record tables of the state: state field and table name. */
const TABLE_FIELDS: [keyof AppState, JournalTable][] = [
  ['people', 'person'],
  ['statuses', 'status'],
  ['requests', 'request'],
  ['guards', 'guard'],
  ['caps', 'cap'],
];

const SAME_JSON = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * True when a value changed the way the Store sees it: another reference, and for a list or a record another item or entry
 * reference (the Store compares entry by entry, `diffMap`). Primitives compare by value.
 */
export function valueChanged(a: unknown, b: unknown): boolean {
  if (a === b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return true;
    const known = new Set<unknown>(a);
    return b.some((x) => !known.has(x));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return true;
    const ra = a as Record<string, unknown>;
    const rb = b as Record<string, unknown>;
    return kb.some((k) => !(k in ra) || ra[k] !== rb[k]);
  }
  return true;
}

/** The settings keys whose value differs (another reference AND another JSON text, so a rebuilt equal value is no change). */
export function settingsKeysChanged(a: Settings, b: Settings): (keyof Settings)[] {
  if (a === b) return [];
  const ra = a as unknown as Record<string, unknown>;
  const rb = b as unknown as Record<string, unknown>;
  const keys = new Set([...Object.keys(ra), ...Object.keys(rb)]);
  return [...keys].filter((k) => ra[k] !== rb[k] && !SAME_JSON(ra[k], rb[k])) as (keyof Settings)[];
}

const settingsAreas = (keys: (keyof Settings)[], into: Set<DeskArea>): void => {
  for (const k of keys) {
    // a key this table does not know (written by a newer version) is judged as «forms»: never silently free
    const area = k in SETTINGS_DESK ? SETTINGS_DESK[k] : 'forms';
    if (!isFree(area)) into.add(area);
  }
};

/**
 * The desk areas a change from `prev` to `next` touches. Pure; costs one pass of reference checks (a table whose reference
 * did not change is never looked into).
 */
export function areasChanged(prev: AppState, next: AppState): Set<DeskArea> {
  const out = new Set<DeskArea>();
  for (const [field, table] of TABLE_FIELDS) {
    const area = TABLE_DESK[table];
    if (!isFree(area) && !out.has(area) && valueChanged(prev[field], next[field])) out.add(area);
  }
  for (const key of Object.keys(KV_DESK) as KvAreaKey[]) {
    const area = KV_DESK[key];
    const a = (prev as unknown as Record<string, unknown>)[key];
    const b = (next as unknown as Record<string, unknown>)[key];
    if (a === b) continue;
    if (area === 'keys') settingsAreas(settingsKeysChanged(prev.settings, next.settings), out);
    else if (!isFree(area) && !out.has(area) && valueChanged(a, b)) out.add(area);
  }
  return out;
}

/** The part of an undo patch this file reads (the full shape is `Patch` of main/shared/db/patch.ts). */
export interface PatchAreas {
  person: { put: unknown[]; del: unknown[] };
  status: { put: unknown[]; del: unknown[] };
  guard: { put: unknown[]; del: unknown[] };
  cap: { put: unknown[]; del: unknown[] };
  request?: { put: unknown[]; del: unknown[] };
  kv: { put: [string, unknown][] };
  kvd?: { key: string }[];
}

/**
 * The desk areas an undo patch would touch. `settings` in the patch is the whole old record: the keys that differ from
 * `settingsNow` are the keys the undo changes.
 */
export function areasOfPatch(patch: PatchAreas, settingsNow: Settings): Set<DeskArea> {
  const out = new Set<DeskArea>();
  const add = (a: DeskAreaOrAny | 'keys') => {
    if (!isFree(a) && a !== 'keys') out.add(a);
  };
  const rows = (t: JournalTable, r?: { put: unknown[]; del: unknown[] }) => {
    if (r && (r.put.length || r.del.length)) add(TABLE_DESK[t]);
  };
  rows('person', patch.person);
  rows('status', patch.status);
  rows('guard', patch.guard);
  rows('cap', patch.cap);
  rows('request', patch.request);
  for (const [k, v] of patch.kv.put) {
    if (!(k in KV_DESK)) continue;
    if (k === 'settings') settingsAreas(settingsKeysChanged(v as Settings, settingsNow), out);
    else add(KV_DESK[k as KvAreaKey]);
  }
  for (const e of patch.kvd ?? []) if (e.key in KV_DESK) add(KV_DESK[e.key as KvAreaKey]);
  return out;
}

/** True when the desk of this PC owns the area. */
export const ownsArea = (org: OrgFile, area: DeskArea): boolean => ownerOf(org, area) === selfDesk(org);

/** True when the desk of this PC owns every one of the areas. */
export const ownsAll = (org: OrgFile, areas: Iterable<DeskArea>): boolean => [...areas].every((a) => ownsArea(org, a));

/** The name of the desk that owns `area`. */
export const ownerName = (org: OrgFile, area: DeskArea): string => {
  const id = ownerOf(org, area);
  return desksOf(org).find((d) => d.id === id)?.name ?? desksOf(org).find((d) => d.id === MAIN_DESK)?.name ?? '';
};

/**
 * null when this PC owns every area of the change, else «Αυτό το αλλάζει το <desk>.» with the name of the owner of the FIRST
 * area (in the order of `areas`) this PC does not own.
 */
export function deskRefusal(org: OrgFile, areas: Iterable<DeskArea>): string | null {
  for (const a of areas) if (!ownsArea(org, a)) return 'Αυτό το αλλάζει το ' + deskNoun(ownerName(org, a)) + '.';
  return null;
}

/** What `maskChange` gives: the state to keep, and the areas whose changes were left out. */
export type Masked = { ok: true; state: AppState; dropped: DeskArea[] } | { ok: false; error: string };

/**
 * The part of a change this desk may keep. A command often changes more than its own area: a leave (Καταστάσεις) also
 * empties the seats of the man (Υπηρεσίες). The plan (Michael 15/12): «A clash between areas (1ο gives a leave, 3ο had him
 * on duty that day) shows with the existing banner of broken seats, on the desk that owns the seat». So: when the change
 * touches at least one area this desk owns, the parts of the areas it does not own are put back as they were (`dropped`
 * names them); when it touches only areas of other desks, it is refused. Tables and `kv` keys are kept or put back whole;
 * settings per key. `'any'` parts always stay.
 */
export function maskChange(org: OrgFile, prev: AppState, next: AppState): Masked {
  const areas = areasChanged(prev, next);
  const dropped = [...areas].filter((a) => !ownsArea(org, a));
  if (!dropped.length) return { ok: true, state: next, dropped };
  if (dropped.length === areas.size) return { ok: false, error: deskRefusal(org, dropped) as string };
  const off = new Set(dropped);
  const out = { ...next } as unknown as Record<string, unknown>;
  const was = prev as unknown as Record<string, unknown>;
  for (const [field, table] of TABLE_FIELDS) {
    const area = TABLE_DESK[table];
    if (!isFree(area) && off.has(area)) out[field] = was[field];
  }
  // why: own values typed for a person who is left out must not stay under a number the next new person takes
  if (off.has('people')) out.ownFields = was.ownFields;
  for (const key of Object.keys(KV_DESK) as KvAreaKey[]) {
    const area = KV_DESK[key];
    if (area === 'keys') out[key] = maskSettings(off, prev.settings, next.settings);
    else if (!isFree(area) && off.has(area)) out[key] = was[key];
  }
  return { ok: true, state: out as unknown as AppState, dropped };
}

/** `next` settings with the keys of the areas in `off` put back to `prev` (a key missing in `prev` is removed). */
function maskSettings(off: Set<DeskArea>, prev: Settings, next: Settings): Settings {
  const keys = settingsKeysChanged(prev, next).filter((k) => {
    const area = k in SETTINGS_DESK ? SETTINGS_DESK[k] : 'forms';
    return !isFree(area) && off.has(area);
  });
  if (!keys.length) return next;
  const out = { ...next } as unknown as Record<string, unknown>;
  const was = prev as unknown as Record<string, unknown>;
  for (const k of keys) {
    if (k in was) out[k] = was[k];
    else delete out[k];
  }
  return out as unknown as Settings;
}

/** «Δεν άλλαξαν: Υπηρεσίες (τα αλλάζει το 3ο Γραφείο).» for the areas `maskChange` left out. */
export const droppedText = (org: OrgFile, dropped: readonly DeskArea[]): string =>
  'Δεν άλλαξαν: ' + dropped.map((a) => `${DESK_AREAS[a]} (τα αλλάζει το ${deskNoun(ownerName(org, a))})`).join(', ') + '.';
