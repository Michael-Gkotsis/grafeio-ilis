// The invitation of a new desk of the same office: the file `.gid`, made on the main desk and opened once on the new PC (L3.1a).
//
// Purpose: `deskInviteName`, `planDeskInvite`, `makeDeskInviteBytes`, `readDeskInvite`, `checkDeskOpen`, `deskOrgOf`.
// Does NOT: open dialogs, flush the Store, swap the database or relaunch (deskIpc.ts does, with `swapDatabase` of the restore).
// Owner layer: main (architecture), `features/org`. Pure on bytes and `OrgFile`, so a test uses temp folders.
// Why: the new desk gets the FULL database once (gzip JSON `{ meta, db: base64 }`); from then on it is another desk of the
//   same office (`self` is the id of the main desk's office, `desk` is its own id). Reading never throws: the file may be junk.
//   A file from a newer app (`meta.schema` above this app's) is refused: the database could not be opened.
// Covering test: test/levels-desks.test.ts.
import { gunzipSync, gzipSync } from 'zlib';
import {
  addDesk,
  hasDesks,
  hasTree,
  readDesks,
  readOffice,
  type Desk,
  type DeskArea,
  type Office,
  type OrgFile,
} from '../../../core/org';
import { fileSafe } from './names';

/** The extension of a desk invitation. */
export const DESK_EXT = '.gid';

/** The meta of a desk invitation. `schema` = the `SCHEMA_VERSION` of the database inside. */
export interface DeskInviteMeta {
  v: 1;
  kind: 'desk';
  at: string;
  appVersion: string;
  schema: number;
  office: Office;
  parent?: Office;
  desk: Desk;
  desks: Desk[];
}

const SQLITE = 'SQLite format 3\0';

/** `Πρόσκληση <desk> του <office>.gid`. */
export const deskInviteName = (desk: string, office: string): string =>
  fileSafe(`Πρόσκληση ${desk} του ${office}.${DESK_EXT.slice(1)}`);

/** The new desk on the main desk: the org file with it added, or the Greek reason it cannot be. Also needs the own office name. */
export function planDeskInvite(
  org: OrgFile,
  name: string,
  areas: readonly DeskArea[],
  newId: string,
): { ok: true; org: OrgFile; desk: Desk } | { ok: false; error: string } {
  return addDesk(org, name, areas, newId);
}

/** The bytes of the invitation of `desk` (`org` = the org file AFTER `planDeskInvite`) with the database bytes `db`. */
export function makeDeskInviteBytes(
  org: OrgFile,
  desk: Desk,
  at: string,
  env: { schema: number; appVersion: string },
  db: Uint8Array,
): Buffer {
  const meta: DeskInviteMeta = {
    v: 1,
    kind: 'desk',
    at,
    appVersion: env.appVersion,
    schema: env.schema,
    office: org.self,
    ...(org.parent && { parent: org.parent }),
    desk,
    desks: org.desks ?? [],
  };
  return gzipSync(JSON.stringify({ meta, db: Buffer.from(db).toString('base64') }));
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const NOT_INVITE = 'Το αρχείο δεν είναι πρόσκληση γραφείου.';

/** Reads the invitation. Junk of any kind answers `NOT_INVITE`; never throws. */
export function readDeskInvite(
  bytes: Uint8Array,
): { ok: true; meta: DeskInviteMeta; db: Buffer } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(gunzipSync(bytes).toString('utf8'));
    const json = isObj(parsed) ? parsed : {};
    const m = isObj(json.meta) ? json.meta : null;
    if (m?.v !== 1 || m.kind !== 'desk' || typeof json.db !== 'string') return { ok: false, error: NOT_INVITE };
    const office = readOffice(m.office);
    const parent = readOffice(m.parent);
    const desks = readDesks(m.desks);
    const id = isObj(m.desk) && typeof m.desk.id === 'string' ? m.desk.id : '';
    const desk = desks?.find((d) => d.id === id);
    const { at, appVersion, schema } = m;
    if (!office || !desks || !desk || desk.id === 'main') return { ok: false, error: NOT_INVITE };
    if (typeof at !== 'string' || typeof appVersion !== 'string') return { ok: false, error: NOT_INVITE };
    if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) return { ok: false, error: NOT_INVITE };
    const db = Buffer.from(json.db, 'base64');
    if (db.subarray(0, SQLITE.length).toString('latin1') !== SQLITE) return { ok: false, error: NOT_INVITE };
    return {
      ok: true,
      meta: { v: 1, kind: 'desk', at, appVersion, schema, office, ...(parent && { parent }), desk, desks },
      db,
    };
  } catch {
    return { ok: false, error: NOT_INVITE };
  }
}

/** The Greek reason this PC cannot open `meta` (a newer database, or it is already a desk or has a tree), or null. */
export function checkDeskOpen(org: OrgFile, meta: DeskInviteMeta, schema: number): string | null {
  if (meta.schema > schema) {
    return 'Η πρόσκληση είναι από νεότερη έκδοση της εφαρμογής. Βάλε πρώτα την τελευταία έκδοση σε αυτόν τον υπολογιστή.';
  }
  if (hasDesks(org) || hasTree(org) || org.desk) {
    return 'Αυτός ο υπολογιστής είναι ήδη γραφείο με δικά του γραφεία ή δικό του δέντρο. Η πρόσκληση γραφείου ανοίγει μόνο σε υπολογιστή που ξεκινά.';
  }
  return null;
}

/** The org file of the new desk: the same office, the office above, no offices below, its own desk id. */
export const deskOrgOf = (meta: DeskInviteMeta): OrgFile => ({
  self: meta.office,
  ...(meta.parent && { parent: meta.parent }),
  children: [],
  remindDays: 1,
  desks: meta.desks,
  desk: meta.desk.id,
});
