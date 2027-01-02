// What `Store.load` reads from the `kv` table: the part of the app state that is kept as one JSON value per key.
//
// Purpose: `applyKv` puts every kv value into the state, with the default for a key that is missing (an old database
//   has no `cadreNoDuty` and no `cadreGrants`: they stay undefined, as before).
// Does NOT: read the database (store.ts does) or list the keys (kv.ts); it writes one kv row only in `writeKv`.
// Owner layer: main (architecture), `shared/db`. Why: moved out of `Store.load`, so the oversize store.ts does not grow
//   with every new kv key.
// Covering test: test/db.test.ts.
import type { Database } from 'sql.js';
import type { Patch } from './patch';
import { entriesOf, isRetiredKv } from './kv';
import type { Changes } from './journal';
import { DEFAULT_RULES, DEFAULT_SETTINGS, migrateSettings, type AppState } from '../../../shared/domain';
import { readViews } from '../../../core/tableview/savedView';
import { readPaperLog } from '../../../core/forms/paperLog';
import { readApart, readWishes } from '../../../core/duty/wishes';
import { readClashes } from '../../../core/org/deskClash';
import { readProposals } from '../../../core/org/proposals';
import { readOwnFields } from '../../../core/people/ownFields';
import { readWeaponPlans } from '../../../core/armory/readPlans';
import { readRoomPlans } from '../../../core/rooms/readPlans';
import { readOrders, readOrdersDone } from '../../../core/org/orders';
import { normNote } from '../../../shared/notes';

/** The kv rows by key, the JSON already parsed. */
export type KvValues = ReadonlyMap<string, unknown>;

/** Sets the kv-kept fields of `s` from `kv`. `s` is the fresh state of `emptyState()`. */
export function applyKv(s: AppState, kv: KvValues): void {
  const get = <T>(key: string, fallback: T): T => (kv.get(key) as T | undefined) || fallback;
  s.rules = { ...DEFAULT_RULES, ...get('rules', {}) };
  s.settings = migrateSettings({
    ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    rev: 0,
    ...get('settings', {}),
  });
  s.printed = get('printed', {});
  s.baseline = get('baseline', {});
  s.hkaiManual = get('hkaiManual', {});
  s.cadreList = get('cadreList', []);
  s.cadreAbs = get('cadreAbs', []);
  s.dutyLog = get('dutyLog', {});
  s.nightTraining = get('nightTraining', {});
  s.weaponLog = get('weaponLog', []);
  s.dutyFix = get('dutyFix', []);
  s.notes = get<Parameters<typeof normNote>[0][]>('notes', []).map(normNote);
  s.outNotes = get('outNotes', {});
  s.imer = get('imer', {});
  s.hd = get('hd', {});
  s.dayPlan = get('dayPlan', {});
  s.backFix = get('backFix', []);
  s.lastExpire = get('lastExpire', '');
  const noDuty = kv.get('cadreNoDuty');
  if (noDuty) s.cadreNoDuty = noDuty as AppState['cadreNoDuty']; // an old database has none: stays as before
  const duties = kv.get('cadreDuties');
  if (duties) s.cadreDuties = duties as AppState['cadreDuties']; // an old database has none: stays as before
  const dutyOf = kv.get('cadreDutyOf');
  if (dutyOf) s.cadreDutyOf = dutyOf as AppState['cadreDutyOf'];
  const assets = kv.get('assets');
  if (assets) s.assets = assets as AppState['assets']; // an old database has none: stays as before
  const assetLog = kv.get('assetLog');
  if (assetLog) s.assetLog = assetLog as AppState['assetLog'];
  const gone = kv.get('gone');
  if (gone) s.gone = gone as AppState['gone']; // an old database has none (core/people/personDelete.ts)
  const props = kv.get('proposals');
  if (props) s.proposals = readProposals(props); // an old database has none (core/org/proposals.ts)
  const ordOut = kv.get('ordersOut');
  if (ordOut) s.ordersOut = readOrders(ordOut); // an old database has none (core/org/orders.ts)
  const ordIn = kv.get('ordersIn');
  if (ordIn) s.ordersIn = readOrdersDone(ordIn);
  const clash = kv.get('deskClash');
  if (clash) s.deskClash = readClashes(clash); // an old database has none (core/org/deskClash.ts)
  const papers = kv.get('paperLog');
  if (papers) s.paperLog = readPaperLog(papers); // an old database has none (core/forms/paperLog.ts)
  const wishes = kv.get('wishes');
  if (wishes) s.wishes = readWishes(wishes); // an old database has none (core/duty/wishes.ts)
  const apart = kv.get('apart');
  if (apart) s.apart = readApart(apart);
  const views = kv.get('tableViews');
  if (views) s.tableViews = readViews(views); // an old database has none (core/tableview/savedView.ts)
  const own = kv.get('ownFields');
  if (own) s.ownFields = readOwnFields(own); // an old database has none (core/people/ownFields.ts)
  const plans = kv.get('roomPlans');
  if (plans) s.roomPlans = readRoomPlans(plans); // an old database has none (core/rooms/readPlans.ts)
  const armory = kv.get('weaponPlans');
  if (armory) s.weaponPlans = readWeaponPlans(armory); // an old database has none (core/armory/readPlans.ts)
  const once = kv.get('dutyOnce');
  if (once) s.dutyOnce = once as AppState['dutyOnce']; // an old database has none: every duty counts
  const stay = kv.get('outStay');
  if (stay) s.outStay = stay as AppState['outStay']; // an old database has none: nobody «Μένει» (core/outs/autoOut.ts)
  s.dutyHand = (kv.get('dutyHand') as AppState['dutyHand']) || {}; // an old database has none: stays empty
  const grants = kv.get('cadreGrants');
  if (grants) s.cadreGrants = grants as AppState['cadreGrants']; // an old database has none: stays as before
}

/**
 * Writes one kv row. A value that is `undefined` has no JSON text and cannot be bound, so its row goes instead (P-243:
 * the state of a new ΕΣΣΟ once lacked `gone` and every start stopped with «tried to bind a value of an unknown type»).
 * @returns the JSON text written (the journal reuses it), or null when the row was removed.
 */
export function writeKv(db: Database, key: string, value: unknown): string | null {
  if (value === undefined) {
    db.run('DELETE FROM kv WHERE key = ?', [key]);
    return null;
  }
  const json = JSON.stringify(value);
  db.run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, json]);
  return json;
}

/**
 * Undo of an action of an older version that changed a retired row (`RETIRED_KV`, not in the state): the entries of the step
 * go straight back into the row, the other entries stay. Runs inside the transaction of the undo; the change is journaled.
 */
export function revertRetired(db: Database, kvd: Patch['kvd'], jr: Changes | null): void {
  for (const e of kvd || []) {
    if (!isRetiredKv(e.key)) continue;
    const row = db.exec('SELECT value FROM kv WHERE key = ?', [e.key])[0]?.values[0]?.[0];
    const before: unknown = row === undefined ? [] : JSON.parse(String(row));
    const m = entriesOf(e.key, before);
    for (const k of e.del) m.delete(k);
    for (const [k, v] of e.put) m.set(k, v);
    const after = [...m.values()];
    const json = writeKv(db, e.key, after); // apart: `jr?.kv(…)` with journal off would not run it
    jr?.kv(e.key, before, after, json);
  }
}
