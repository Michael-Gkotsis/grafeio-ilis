// The ΗΚΑΙ rows and columns: the form's base rows, the user's own rows, the prevented / absent columns, and the guess
// of the row of a rank.
//
// Purpose: `hkRowsOf` / `hkRowList` / `hkCadreRows` (rows in form order), `hkRowClaim` / `hkOfRank` / `hkClaimOf`
//   (which own row collects a rank), `HK_K` / `HK_A` (the columns), `userItem` and `guessHk` (category from a rank).
// Does NOT: count anybody on the form (core/hkai and exports.ts do), or decide how a leave counts (kinds.ts).
// Owner layer: core/people (no fs, no Electron, no React); imports ranks.ts only.
// Why: the columns are here and not in rules.ts so that leaves can see them too (it would be a circular dependency).
// @decision Michael 18/10: the user can add ΗΚΑΙ rows («Ίλαρχος, Λοχαγός, Ταγματάρχης…»).
// Covering tests: test/lists.test.ts, test/origin.test.ts, test/cadre-tab.test.ts.
import { TYPES, type TypeKey } from '../model/status';
import { itemKey, originRow, rankTxt, SCHOOL_MOVE, TAP_LEAVE } from './ranks';
import type { HkColDef, UserLists, ListId, ListItem } from '../model/lists';

/**
 * ΗΚΑΙ rows (ranks): the form's base rows and the ones the user added. Each own row goes under another row, among the
 * officers (ΑΞΚΩΝ) or the other ranks (ΟΠΛΙΤΩΝ), and collects the ranks chosen for it. On the form it becomes a new
 * row with its formulas and counts in the totals (exports.ts).
 * @decision Michael 18/10: «Ίλαρχος, Λοχαγός, Ταγματάρχης…»
 */
export const HK_OFFICERS = ['Επίλαρχοι', 'Ίλαρχοι', 'Ανθυπίλαρχοι-Ανθλγοι', 'Ανθυπασπιστές', 'ΔΕΑ'];
/** Base ΗΚΑΙ rows of the other ranks (ΟΠΛΙΤΩΝ), in form order. */
export const HK_NCO = [
  'Αρχιλοχίες',
  'Επιλοχίες',
  'Λοχίες',
  'Δεκανείς',
  'ΕΠΟΠ Στρατιώτης',
  'ΟΒΑ Στρατιώτης',
  'Στρατιώτες',
];
/**
 * The ΗΚΑΙ rows: officers, other ranks, civilians (own rows of the group `civ` only: they come after «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ»
 * and count only in «ΓΕΝΙΚΟ ΣΥΝΟΛΟ»), and the names of the user's own rows.
 * @decision Michael 11/12 (PR 2.23): a civilian (Μ.Υ.) is not an Οπλίτης; the total strength stays the same.
 */
export interface HkRows {
  off: string[];
  nco: string[];
  civ: string[];
  own: Set<string>;
}
const rowsIdx = new WeakMap<object, HkRows>();
/**
 * Resolves the ΗΚΑΙ rows for the user's Λίστες; cached per `hkRows` array. Without own rows it returns the base rows.
 */
export function hkRowsOf(lists?: UserLists): HkRows {
  const key = lists?.hkRows;
  if (!key?.length) return { off: HK_OFFICERS, nco: HK_NCO, civ: [], own: new Set() };
  let r = rowsIdx.get(key);
  if (r) return r;
  const off = [...HK_OFFICERS],
    nco = [...HK_NCO],
    civ: string[] = [];
  const own = new Set<string>();
  const taken = new Set([...off, ...nco, 'ΣΥΝΟΛΟ ΑΞΚΩΝ', 'ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ', 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'].map(itemKey));
  for (const x of key) {
    const k = itemKey(x.name || '');
    if (!k || taken.has(k)) continue;
    taken.add(k);
    own.add(x.name);
    const list = x.grp === 'off' ? off : x.grp === 'civ' ? civ : nco;
    const i = x.after ? list.indexOf(x.after) : -1;
    list.splice(i >= 0 ? i + 1 : list.length, 0, x.name);
  }
  r = { off, nco, civ, own };
  rowsIdx.set(key, r);
  return r;
}
/** All rows in form order (officers, other ranks, then the civilian rows after the total of the other ranks). */
export const hkRowList = (lists?: UserLists) => {
  const r = hkRowsOf(lists);
  return [...r.off, ...r.nco, ...r.civ];
};
/**
 * Rows a cadre member can go into: all except «Στρατιώτες», plus the user's own. Below ΣΥΝΟΛΟ ΑΞΚΩΝ everybody is
 * cadre (NCOs who count in ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ); only the Στρατιώτες are not.
 * @decision Michael 21/10
 */
export const HK_SOLDIERS_ROW = 'Στρατιώτες';
/** ΗΚΑΙ rows a cadre member can be counted in (all but «Στρατιώτες»). */
export const hkCadreRows = (lists?: UserLists) => hkRowList(lists).filter((x) => x !== HK_SOLDIERS_ROW);
/** Rows where the user types how many cadre there are, when they are not entered by name. */
export const cadreCountRows = (lists?: UserLists) => hkCadreRows(lists);
/** The user's own row that collects a rank (grp: only from that group). */
export function hkRowClaim(lists: UserLists | undefined, rank: string, grp?: 'off' | 'nco'): string | undefined {
  const k = itemKey(rank || '');
  if (!k || !lists?.hkRows?.length) return undefined;
  const own = hkRowsOf(lists).own;
  return lists.hkRows.find(
    (x) => own.has(x.name) && (!grp || x.grp === grp) && (x.ranks || []).some((r) => itemKey(r) === k),
  )?.name;
}

/** The ΗΚΑΙ row set for a user-defined rank (else undefined: the app derives it from the name). */
export function hkOfRank(
  lists: UserLists | undefined,
  id: 'soldierRanks' | 'cadreRanks',
  rank: string,
): string | undefined {
  const k = itemKey(rank);
  if (!k) return undefined;
  return (lists?.[id]?.add || []).find((x) => x.hk && itemKey(x.name) === k)?.hk;
}

/** A user's own list item by name (ignoring accents and dots), or undefined. */
export const userItem = (
  lists: UserLists | undefined,
  id: ListId,
  name: string | undefined,
  border = false,
): ListItem | undefined => {
  const k = itemKey(name || '');
  const own = k ? (lists?.[id]?.add || []).find((x) => itemKey(x.name) === k) : undefined;
  // «ΣΧΟΛΕΙΟ» is ready for every unit (ranks.ts SCHOOL_MOVE) until the user has an item of that name
  if (own) return own;
  if (id === 'leaveKinds' && border && k === itemKey(TAP_LEAVE.name)) return TAP_LEAVE; // G1: ready ΤΑΠ, only in a border unit
  return id === 'moveWhys' && k === itemKey(SCHOOL_MOVE.name) ? SCHOOL_MOVE : undefined;
};
/**
 * ΗΚΑΙ columns: prevented (HK_K) and absent (HK_A), as [key, short label, full label]. They are here and not in
 * rules.ts so that leaves can see them too (circular dependency).
 */
export const HK_K: [string, string, string][] = [
  ['yp', 'Υπηρ.', 'Υπηρεσία εντός στρατοπέδου'],
  ['ey', 'ΕΥ', 'Ελεύθεροι υπηρεσίας'],
  ['tim', 'Τιμ.', 'Τιμωρημένοι'],
  ['bl', '', '(κενή στήλη του εντύπου)'],
  ['os', 'Ο/Σ', 'Ο/Σ'],
  ['mag', 'Μαγ.', 'Μαγειρεία'],
  ['sid', 'Σιδ.', 'Σιδηρουργείο'],
  ['kin', 'Κίν.', 'Σε κίνηση'],
];
/** ΗΚΑΙ absent columns as [key, short label, full label]; see HK_K. */
export const HK_A: [string, string, string][] = [
  ['ka', 'Κ.Άδ.', 'Κανονικές άδειες / ΑΜΔ / ΥΕΘΑ'],
  ['an', 'Αναρ.', 'Αναρρωτικές άδειες'],
  ['eid', 'Ειδ.', 'Ειδικές άδειες'],
  ['nos', 'Νοσ.', 'Νοσοκομείο / 401 ΓΣΝΑ'],
  ['prat', 'Πρατ.', 'Πρατήριο'],
  ['adik', 'Αδικ.', 'Αγνοούμενοι / Αδικαιολογήτως'],
  ['fp', 'Φ.Πορ.', 'Φύλλα πορείας - μεταβάσεως'],
  ['fyl', 'Φυλ.', 'Φυλάκια'],
  ['apal', 'Απαλ.', 'Απαλλαγή'],
  ['ekp', 'Εκπ.', 'Αποσπασμένοι σε εκπαίδευση'],
  ['allh', 'Άλλη Μ.', 'Αποσπασμένοι σε άλλη μονάδα'],
];
/** The prevented columns a duty can count in (all of HK_K except the blank column of the form). */
export const SVC_KOL_COLS = HK_K.filter(([k]) => k !== 'bl');
/** The most own ΗΚΑΙ columns a unit can have. */
export const HK_COLS_MAX = 10;
/** The key of an own column: `u1`, `u2`… */
export const HK_COL_KEY = /^u\d+$/;
const NO_OWN_COLS: HkColDef[] = [];
const ownColIdx = new WeakMap<object, HkColDef[]>();
/** The valid own columns: with a name, a known group, a key `u<n>` and no double name (the first one wins). */
export function hkColsOf(lists?: Pick<UserLists, 'hkCols'> | null): HkColDef[] {
  const key = lists?.hkCols;
  if (!key?.length) return NO_OWN_COLS;
  let r = ownColIdx.get(key);
  if (r) return r;
  const seen = new Set<string>(),
    names = new Set<string>();
  r = [];
  for (const x of key) {
    const nm = (x?.name || '').trim();
    if (!nm || !x.key || !HK_COL_KEY.test(x.key) || seen.has(x.key) || (x.grp !== 'kol' && x.grp !== 'abs')) continue;
    const nk = itemKey(nm);
    if (names.has(nk)) continue;
    seen.add(x.key);
    names.add(nk);
    r.push({ key: x.key, name: nm, grp: x.grp, ...(x.short?.trim() ? { short: x.short.trim() } : {}) });
  }
  ownColIdx.set(key, r);
  return r;
}
/** The own column with this key, if it is still in the settings. */
export const hkColOwn = (
  key: string | undefined | null,
  lists?: Pick<UserLists, 'hkCols'> | null,
): HkColDef | undefined => (key && lists?.hkCols?.length ? hkColsOf(lists).find((x) => x.key === key) : undefined);
/** Is `key` a prevented column of the ΗΚΑΙ, base or own? (`bl` is not a column.) */
export const isKolCol = (key: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean =>
  !!key && (HK_K.some((x) => x[0] === key && key !== 'bl') || hkColOwn(key, lists)?.grp === 'kol');
/** Is `key` an absent column of the ΗΚΑΙ, base or own? */
export const isAbsCol = (key: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean =>
  !!key && (HK_A.some((x) => x[0] === key) || hkColOwn(key, lists)?.grp === 'abs');
/** All the columns that count in the ΗΚΑΙ, in its order: prevented (base + own), then absent (base + own). */
export const kolKeysOf = (lists?: Pick<UserLists, 'hkCols'> | null): string[] => [
  ...HK_K.map((x) => x[0]),
  ...hkColsOf(lists)
    .filter((x) => x.grp === 'kol')
    .map((x) => x.key),
];
/** The absent columns, base then own; see `kolKeysOf`. */
export const absKeysOf = (lists?: Pick<UserLists, 'hkCols'> | null): string[] => [
  ...HK_A.map((x) => x[0]),
  ...hkColsOf(lists)
    .filter((x) => x.grp === 'abs')
    .map((x) => x.key),
];
/** The name of a column (the key itself when unknown). */
export const hkColLabel = (key: string, lists?: Pick<UserLists, 'hkCols'> | null): string =>
  hkColOwn(key, lists)?.name || [...HK_K, ...HK_A].find((x) => x[0] === key)?.[2] || key;
/** The short name of a column for tables. */
export const hkColShortOf = (key: string, lists?: Pick<UserLists, 'hkCols'> | null): string => {
  const o = hkColOwn(key, lists);
  if (o) return o.short || o.name;
  // why: the blank column of the form ('bl') has an empty short name on purpose; main prints its key there (a bug)
  const base = [...HK_K, ...HK_A].find((x) => x[0] === key);
  return base ? base[1] : key;
};
/** The tag after an own column in the choice lists. */
export const OWN_COL_TAG = ' (δική σου στήλη)';
/**
 * A valid column for a duty (`BlockDef.hkCol`), a key of the prevented or the absent columns; anything else is
 * undefined. An own column counts only while it is in the settings: if it is deleted the duty goes back to the default.
 */
export const svcColOk = (c: unknown, lists?: Pick<UserLists, 'hkCols'> | null): string | undefined =>
  typeof c === 'string' &&
  (SVC_KOL_COLS.some((x) => x[0] === c) || HK_A.some((x) => x[0] === c) || !!hkColOwn(c, lists))
    ? c
    : undefined;
/** Is this column one of the absent columns (the duty is outside the camp)? */
export const svcAbsent = (c: string | undefined | null, lists?: Pick<UserLists, 'hkCols'> | null): boolean =>
  isAbsCol(c, lists);
/** The default column of a duty kind, as always: cooking `mag`, all the others `yp`. */
export const svcDefault = (kind: string): string => (kind === 'mg' ? 'mag' : 'yp');
/** The ΗΚΑΙ column of a person on a duty of `kind` with `hkCol`. */
export const svcColOf = (kind: string, hkCol?: string, lists?: Pick<UserLists, 'hkCols'> | null): string =>
  svcColOk(hkCol, lists) || svcDefault(kind);
/**
 * The ΗΚΑΙ column of a base status: the user's choice (`lists.typeCols`), else the one of `TYPES`. Only a column of the
 * same group (prevented or absent, base or own) counts; an invalid one (an own column that was deleted) gives the
 * default. undefined = the status has no column.
 * @decision Michael 18/11: «Στήλη ΗΚΑΙ ανά κατάσταση» in Settings.
 */
export function typeHkOf(type: TypeKey, lists?: Pick<UserLists, 'hkCols' | 'typeCols'> | null): string | undefined {
  const def = TYPES[type].hkai;
  const ov = lists?.typeCols?.[type];
  if (!def || !ov || ov === def) return def;
  return (isAbsCol(def, lists) ? isAbsCol(ov, lists) : isKolCol(def, lists) && isKolCol(ov, lists)) ? ov : def;
}
/** The columns a base status can take: those of the group of its default (absent or prevented), base and own. */
export function typeHkChoices(type: TypeKey, lists?: Pick<UserLists, 'hkCols'> | null): [string, string][] {
  const def = TYPES[type].hkai;
  if (!def) return [];
  const abs = isAbsCol(def, lists);
  const own = hkColsOf(lists).filter((x) => x.grp === (abs ? 'abs' : 'kol'));
  return [
    ...(abs ? HK_A : SVC_KOL_COLS).map(([k, , full]) => [k, full] as [string, string]),
    ...own.map((x) => [x.key, x.name + OWN_COL_TAG] as [string, string]),
  ];
}
/**
 * The user's own row that collects someone: by rank and origin together («ΕΠΟΠ ΛΧΙΑΣ»), by rank only or by origin
 * only.
 */
export const hkClaimOf = (lists: UserLists | undefined, rank: string, origin?: string, grp?: 'off' | 'nco') =>
  (origin ? hkRowClaim(lists, rankTxt({ rank, origin }), grp) : undefined) ||
  hkRowClaim(lists, rank, grp) ||
  (origin ? hkRowClaim(lists, origin, grp) : undefined);
/**
 * The ΗΚΑΙ row the user chose for a built-in cadre rank (PR 2.35), or undefined (nothing stored, or the row is gone).
 * @see test/pr235-rank-row.test.ts
 */
export function rankRowOf(lists: UserLists | undefined, rank: string): string | undefined {
  const row = lists?.cadreRow?.[itemKey(rank)];
  return row && hkCadreRows(lists).includes(row) ? row : undefined;
}
/**
 * Guesses the ΗΚΑΙ category from the rank (and origin) the user typed; what was set in Λίστες comes first. ΕΠΟΠ/ΟΒΑ
 * count on their own row only as soldiers: an ΕΠΟΠ ΛΧΙΑΣ is among the Λοχίες.
 */
export const guessHk = (rank: string, lists?: UserLists, origin?: string): string =>
  guessHkKnown(rank, lists, origin) ?? 'Λοχίες';
/**
 * Like `guessHk`, but undefined for a rank the app does not know (e.g. «ΜΥ», a civilian): `guessHk` puts it in «Λοχίες»
 * without asking, so the cadre import asks first (PR 2.28, P-013).
 * @see test/pr228-rank-ask.test.ts
 */
export function guessHkKnown(rank: string, lists?: UserLists, origin?: string): string | undefined {
  const claim = hkClaimOf(lists, rank, origin);
  if (claim) return claim;
  // the row chosen in Λίστες › Βαθμοί στελεχών for this rank (PR 2.35); nothing stored = the rules below, as always
  const chosen = rankRowOf(lists, rank);
  if (chosen) return chosen;
  const own = hkOfRank(lists, 'cadreRanks', rank);
  if (own && hkCadreRows(lists).includes(own)) return own;
  const r = rank.toUpperCase().replace(/[.\s]/g, '');
  if (/ΕΠΧ(?!ΙΑ)|ΕΠΙΛΑΡΧ|ΕΠΛΧΟ|ΤΧΗΣ/.test(r)) return 'Επίλαρχοι';
  if (/ΑΝΘΥΠΑΣ|ΑΝΘΣΤ/.test(r)) return 'Ανθυπασπιστές';
  if (/ΑΝΘΛΧ|ΑΝΘΥΠΙΛ|ΑΝΘΛΓ|ΥΠΛΓ|ΥΠΛΧ/.test(r)) return 'Ανθυπίλαρχοι-Ανθλγοι';
  if (/ΙΛΧ(?!ΙΑ)|ΙΛΑΡΧ|ΛΓΟΣ/.test(r)) return 'Ίλαρχοι';
  if (/ΔΕΑ/.test(r)) return 'ΔΕΑ';
  if (/ΑΡΧΙΛ|ΑΛΧΙ/.test(r)) return 'Αρχιλοχίες';
  if (/ΕΠΙΛ|ΕΠΛΧΙ|ΕΠΧΙΑ/.test(r)) return 'Επιλοχίες';
  if (/ΛΧΙΑΣ|ΛΟΧΙΑΣ/.test(r)) return 'Λοχίες';
  if (/ΔΝΕΑΣ|ΔΕΚΑΝ/.test(r)) return 'Δεκανείς';
  if (/ΕΠΟΠ/.test(r)) return 'ΕΠΟΠ Στρατιώτης';
  if (/ΟΒΑ/.test(r)) return 'ΟΒΑ Στρατιώτης';
  // soldier on the cadre list: ΕΠΟΠ or ΟΒΑ (the origin says which)
  if (/^ΣΤΡ$|^ΣΤΡΑΤΙΩΤ/.test(r)) return originRow(origin) || 'ΕΠΟΠ Στρατιώτης';
  return originRow(origin) || undefined;
}
