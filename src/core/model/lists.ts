// The lists the user fills in (ranks, origins, specialities, penalty and leave kinds…) and their settings shape.
//
// Purpose: `ListId`, `ListItem`, `UserList`, `UserLists` (Settings.lists) with the small configs they carry: the Σ.Ι.
//   table, the statuses table, «ΗΚΑΙ» rows, leave texts, and the two filter names used in report picks.
// Does NOT: hold the base lists (src/shared/ranks.ts) or merge them with the user's additions (listOf there).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: Settings.lists is part of the saved settings; its shape lives in the model so settings.ts needs no import from
//   ranks.ts (which re-exports these types, so existing imports keep working).
// Covering tests: test/lists.test.ts, test/si.test.ts, test/stat.test.ts.
import type { ValueRule } from '../conds/valueRule';
import type { TypeKey } from './status';

// Lists the user fills in (Settings › Λίστες, Michael 13/10). Settings keep only the additions and the base items he
// hid:
// the base lists are in ranks.ts, so without additions everything stays as before.
export type ListId =
  | 'soldierRanks'
  | 'cadreRanks'
  | 'origins'
  | 'specs'
  | 'punKinds'
  | 'leaveKinds'
  | 'cadreAbs'
  | 'medKinds'
  | 'siUnarmed'
  | 'weaponTypes'
  | 'weaponOut'
  | 'subUnits'
  | 'religions'
  | 'eids'
  | 'moveWhys'
  // PF.2 (additive): free-text fields that became lists; an older version ignores these keys of `Settings.lists`
  | 'essos'
  | 'posts'
  | 'roles'
  | 'cadreRoles';
// hk: «ΗΚΑΙ» row where the rank counts · col: «ΗΚΑΙ» column (leave, cadre absence; empty = in the list only)
// acc: how the penalty is written in the text («με δύο (02) ημέρες …») · max: maximum days (a warning)
// like: base medical type (ΕΑ/ΕΥ/ΕΟ/ΕΑΡΒ): in the «ΗΚΑΙ» only ΕΥ counts; duties and out are in the Καταστάσεις table.
// New ones enter as ΕΑΡΒ (no restrictions until the user sets them, Michael 18/10) · code: code in the calendar (empty
// = the base one's)
// back: weapon return reason for a reason of the user's own (empty = «ΛΗΞ <reason>»)
// note: «μόνο σημείωση» (Michael, 4/11): only a note on the soldier; noteBadge: also as a badge on screens, noteXl:
// also in the ΕΑ-ΕΥ Excel
// warn: «μόνο προειδοποίηση» (checkbox): gives a warning when he is put on a duty (e.g. a referral for 401)
// duty/out: only for a leave kind of the user's own with col '-' («Πουθενά», present): goes on duties / goes out
// (otherwise not) (Michael, 3/11)
export interface ListItem {
  name: string;
  hk?: string;
  col?: string;
  acc?: string;
  max?: number;
  like?: TypeKey;
  code?: string;
  warn?: boolean;
  note?: boolean;
  noteBadge?: boolean;
  noteXl?: boolean;
  back?: string;
  duty?: boolean;
  out?: boolean;
  /** The stored copy of a ready leave kind (readyItems.ts): its ΦΕΚ rule still holds; missing = the user's own item. */
  ready?: true;
}
export interface UserList {
  add?: ListItem[];
  hide?: string[];
}
// si: the Σ.Ι. table (si.ts) · stat: the ΕΑ/ΕΥ/ΕΟ… statuses table (stat.ts), whatever the user changed there
// hkRows: «ΗΚΑΙ» rows the user added (Settings › Μονάδα και έντυπα › Γραμμές της ΗΚΑΙ)
// hkCols: the user's own ΗΚΑΙ columns (Settings › Μονάδα και έντυπα › Δικές μου στήλες, Michael 17/11): they go at the end of their group, before «Σύνολο»
// hkNames: another name for a row (key → name), e.g. «Ίλαρχοι» → «Ίλαρχοι-Λοχαγοί»; the key does not change
// leaveText: «Κείμενο στην ΗΚΑΙ» per leave kind (1/11), key leaveKey: t = how the kind is written in 3. ΑΔΕΙΕΣ and 5.
// ΑΙΤΗΣΕΙΣ
// (empty = automatic), dest = the leave's destination is written too («… ΜΕ ΚΑΤΕΥΘΥΝΣΗ ΚΟΡΙΝΘΟ»)
export interface LeaveText {
  t?: string;
  dest?: boolean;
}
export type UserLists = Partial<Record<ListId, UserList>> & {
  si?: SiConfig;
  stat?: StatConfig;
  hkRows?: HkRowDef[];
  hkCols?: (HkColDef | HkInfoColDef)[];
  hkNames?: Record<string, string>;
  /**
   * PR 2.35, additive: the ΗΚΑΙ row the user chose for a BUILT-IN cadre rank (key = `itemKey(rank)`, value = a row of
   * `hkCadreRows`). Missing = the row the rank goes to without it (`guessHk`), so nothing changes until the user picks one.
   * An older version ignores it.
   */
  cadreRow?: Record<string, string>;
  /**
   * «Μετρά ως» (PR 3 of the 2027 ranks): rank key → 'off' (Αξιωματικός) or 'nco' (Οπλίτης), only where it differs from the
   * group of the rank's ΗΚΑΙ row. Additive: an older version ignores it. Read it through core/people/rankSide.ts.
   */
  rankSide?: Record<string, 'off' | 'nco'>;
  leaveText?: Record<string, LeaveText>;
  /** «Κωδικός» in the Πρόγραμμα αδειών per cadre status (key = the status code, or the name of your own); missing = default. */
  planCodes?: Record<string, string>;
  /** «Στήλη ΗΚΑΙ για ΣΤΕΠ»: a prevented column; missing = nowhere (core/model/kol.ts `stepColOf`). */
  stepCol?: string;
  /** Another ΗΚΑΙ column for a base status (only those changed; missing = the one of `TYPES`, `typeHkOf`). */
  typeCols?: Partial<Record<TypeKey, string>>;
};
/**
 * A user's own ΗΚΑΙ column (UserLists.hkCols, Michael 17/11). key = 'u1', 'u2'… (made by the app, stable, never a base
 * key, no ':'); grp: 'kol' prevented (inside the camp) or 'abs' absent; short: short name for tables (else the name).
 */
export interface HkColDef {
  key: string;
  name: string;
  grp: 'kol' | 'abs';
  short?: string;
}
/**
 * What a «Μια τιμή της εφαρμογής» column of the ΗΚΑΙ counts (PC.6b): people with a post / role, in a room (number), with an
 * exit of the day (`outs`), who stay (`stay`), or on a seat of a duty (`svc` = the duty id) that day.
 */
export type HkValSrc =
  | { k: 'post'; v: string }
  | { k: 'role'; v: string }
  | { k: 'room'; v: number }
  | { k: 'outs' }
  | { k: 'stay' }
  | { k: 'svc'; v: string }
  /** A value of an own field («Δικά μου πεδία»): `f` = the field id, `rule` = the condition; an older version drops the column. */
  | { k: 'own'; f: string; rule: ValueRule };
/**
 * A column of the ΗΚΑΙ that belongs to no group (PC.6b, additive, stored in `UserLists.hkCols` next to the kol / abs ones):
 * it is in no total. `val` = a number from the app, `sum` = the sum of other columns (keys). An older version drops it
 * (its `hkColsOf` knows only `kol` and `abs`).
 */
export interface HkInfoColDef {
  key: string;
  name: string;
  grp: 'none';
  short?: string;
  val?: HkValSrc;
  sum?: string[];
}
// name: name (and key) of the row · grp: officers, enlisted or civilians (`civ`, additive: an older version reads it as
// enlisted; the rows come after «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ» and count only in «ΓΕΝΙΚΟ ΣΥΝΟΛΟ») · after: below which row (empty = at the end of the
// group)
// ranks: ranks that count in it (cadre and soldiers), instead of the row they would get
export interface HkRowDef {
  name: string;
  grp: 'off' | 'nco' | 'civ';
  after?: string;
  ranks?: string[];
}
// add: base ones of the user's own (e.g. Ι5) · cats: the user's own or hidden condition categories
// cells: row of the table («Ι3 ΧΩΡΙΣ ΟΠΛΟ» or «Ι3 ΧΩΡΙΣ ΟΠΛΟ · ΟΡΘΟΠΑΙΔΙΚΟ») → duty (block id) → goes in or not
export interface SiConfig {
  add?: string[];
  cats?: { add?: string[]; hide?: string[] };
  cells?: Record<string, Record<string, boolean>>;
}
export type StatCell = 'yes' | 'last' | 'no';
// cells: row («EA» or «EA:ΕΛ ΓΥΜΝ») → duty (block id) → value · out: row → goes out
export interface StatConfig {
  cells?: Record<string, Record<string, StatCell>>;
  out?: Record<string, boolean>;
}
export type RosterFilter = 'all' | 'leave' | 'pun' | 'post' | 'inactive' | 'dnright';
export type WeaponFilter = 'all' | 'with' | 'out' | 'away' | 'without' | 'unarmed' | 'dup' | 'return';
