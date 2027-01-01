// The columns of the ΗΚΑΙ that belong to no group, and the headings the user chose for the columns of the form (PC.6b).
//
// Purpose: `hkInfoColsOf` (the valid «Χωρίς ομάδα» columns of `lists.hkCols`: a number from the app `val`, or the sum of
//   other columns `sum`), `cleanHkInfo` (the check of the list the screen sends), `hkHeadsOf` / `withHead` (the other headings
//   `settings.hkai.heads`) and the settings-aware names `hkColLabelS` / `hkColShortS` used by the new screens.
// Does NOT: count anybody (core/hkai/hkValueCounts.ts), write the Excel (main/shared/forms/hkaiInfoCols.ts) or change the
//   old `hkColsOf`, `kolKeysOf`, `absKeysOf` (they still give only the prevented and absent columns, so every total is as before).
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: Michael 15/12 (mockup C13). All the stored shapes are OPTIONAL and additive: an older version drops a column with
//   `grp: 'none'` and ignores `heads`, so nothing breaks there.
// Covering test: test/pc6b-cols.test.ts.
import { readRule } from '../conds/valueRule';
import type { HkInfoColDef, HkValSrc, UserLists } from '../model/lists';
import type { HkaiSettings } from '../model/hkaiSettings';
import { HK_A, HK_COL_KEY, HK_K, absKeysOf, hkColLabel, hkColShortOf, kolKeysOf } from './hkRows';
import { itemKey } from './ranks';

/** The longest heading on the paper. */
export const HK_HEAD_MAX = 40;
/** The most columns with no group. */
export const HK_INFO_MAX = 5;
/** The columns that total: [key, short, name]. They have no group; their heading can change. */
export const HK_TOTAL_COLS: [string, string, string][] = [
  ['sum', 'ΔΥΝΑΜΗ', 'Σύνολο'],
  ['sumK', 'ΣΥΝ. ΚΩΛ.', 'Σύνολο κωλυομένων'],
  ['sumA', 'ΣΥΝ. ΑΠ.', 'Σύνολο απόντων'],
  ['avail', 'ΔΙΑΘ.', 'Διαθέσιμοι'],
];
/** The keys whose heading on the paper can change: the columns that count people (not the blank one) and the totals. */
export const HK_HEAD_KEYS: string[] = [
  ...HK_K.filter(([k]) => k !== 'bl').map(([k]) => k),
  ...HK_A.map(([k]) => k),
  ...HK_TOTAL_COLS.map(([k]) => k),
];

const NO_INFO: HkInfoColDef[] = [];
const infoIdx = new WeakMap<object, HkInfoColDef[]>();
const VAL_KINDS = ['post', 'role', 'room', 'outs', 'stay', 'svc', 'own'];

/** Is `v` a value the app can count (`HkValSrc`)? */
export function isValSrc(v: unknown): v is HkValSrc {
  const x = v as { k?: unknown; v?: unknown; f?: unknown; rule?: unknown } | null;
  if (!x || typeof x.k !== 'string' || !VAL_KINDS.includes(x.k)) return false;
  if (x.k === 'outs' || x.k === 'stay') return true;
  if (x.k === 'own') return typeof x.f === 'string' && x.f.trim() !== '' && readRule(x.rule) !== null;
  if (x.k === 'room') return Number.isInteger(x.v) && (x.v as number) >= 1;
  return typeof x.v === 'string' && x.v.trim() !== '';
}

const countKeys = (lists?: UserLists): string[] => [...kolKeysOf(lists), ...absKeysOf(lists)].filter((k) => k !== 'bl');

/**
 * The valid columns with no group, in the stored order: a name, a key `u<n>`, `grp: 'none'`, and a valid `val` OR a `sum` of
 * columns that count people (a key that is gone is left out of the sum; a sum with none left is not valid).
 */
export function hkInfoColsOf(lists?: Pick<UserLists, 'hkCols'> | null): HkInfoColDef[] {
  const key = lists?.hkCols;
  if (!key?.length) return NO_INFO;
  let r = infoIdx.get(key);
  if (r) return r;
  const valid = new Set(countKeys(lists as UserLists));
  const seen = new Set<string>(),
    names = new Set<string>();
  r = [];
  for (const x of key as Partial<HkInfoColDef>[]) {
    const nm = (x?.name || '').trim();
    if (x?.grp !== 'none' || !nm || !x.key || !HK_COL_KEY.test(x.key) || seen.has(x.key) || names.has(itemKey(nm)))
      continue;
    const sum = Array.isArray(x.sum) ? [...new Set(x.sum.filter((k) => valid.has(k)))] : [];
    if (!isValSrc(x.val) && !sum.length) continue;
    seen.add(x.key);
    names.add(itemKey(nm));
    r.push({
      key: x.key,
      name: nm,
      grp: 'none',
      ...(x.short?.trim() ? { short: x.short.trim() } : {}),
      ...(isValSrc(x.val) ? { val: x.val } : { sum }),
    });
  }
  infoIdx.set(key, r);
  return r;
}

/** What the screen sends for one column with no group: no `key` = a new column. */
export interface HkInfoInput {
  key?: string;
  name: string;
  short?: string;
  val?: HkValSrc;
  sum?: string[];
}
const clean = (v: string | undefined, max: number) => (v || '').replace(/\s+/g, ' ').trim().slice(0, max).trim();

/**
 * Checks the list of the columns with no group; an error is an `Error` with a sentence in Greek.
 * @param before  the columns that exist now (their keys stay)
 * @param taken   keys and names already used by the prevented and absent columns (`keys`, `names` as `itemKey`)
 * @param counts  the keys of the columns that count people after this save (what a sum may add)
 */
export function cleanHkInfo(
  list: HkInfoInput[],
  before: HkInfoColDef[],
  taken: { keys: string[]; names: Set<string> },
  counts: string[],
): HkInfoColDef[] {
  if (list.length > HK_INFO_MAX) throw new Error('Το πολύ ' + HK_INFO_MAX + ' στήλες χωρίς ομάδα');
  const have = new Set(before.map((x) => x.key)),
    used = new Set<string>(),
    names = new Set(taken.names);
  let n = Math.max(
    0,
    ...[...before.map((x) => x.key), ...taken.keys, ...list.map((x) => x.key || '')].map(
      (k) => +(/^u(\d+)$/.exec(k)?.[1] || 0),
    ),
  );
  return list.map((x) => {
    const name = clean(x.name, 40);
    if (!name) throw new Error('Γράψε όνομα για τη στήλη');
    const k = itemKey(name);
    if (names.has(k)) throw new Error('Υπάρχει ήδη στήλη «' + name + '» στην ΗΚΑΙ');
    if (k.startsWith(itemKey('Σύνολο'))) throw new Error('Το όνομα «' + name + '» μοιάζει με σύνολο· διάλεξε άλλο');
    names.add(k);
    const sum = [...new Set(x.sum || [])];
    if (x.val && sum.length) throw new Error('Η στήλη «' + name + '» έχει και τιμή και άθροισμα· άφησε ένα');
    if (!x.val && sum.length < 2) throw new Error('Το άθροισμα της «' + name + '» θέλει τουλάχιστον δύο στήλες');
    if (x.val && !isValSrc(x.val)) throw new Error('Η τιμή της στήλης «' + name + '» δεν είναι σωστή');
    if (sum.some((s) => !counts.includes(s)))
      throw new Error('Το άθροισμα της «' + name + '» έχει στήλη που δεν υπάρχει');
    let key = x.key && have.has(x.key) && !used.has(x.key) ? x.key : '';
    if (!key) key = 'u' + ++n;
    used.add(key);
    const short = clean(x.short, 12);
    return { key, name, grp: 'none' as const, ...(short ? { short } : {}), ...(x.val ? { val: x.val } : { sum }) };
  });
}

/** The valid headings of `settings.hkai.heads`: known key, 1 to 40 letters, never the empty text. */
export function hkHeadsOf(h?: Pick<HkaiSettings, 'heads'> | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h?.heads || {})) {
    const t = clean(typeof v === 'string' ? v : '', HK_HEAD_MAX);
    if (t && HK_HEAD_KEYS.includes(k)) out[k] = t;
  }
  return out;
}

/** The heading of a column of the form when the user did not change it: the name the screens use. */
export const defaultHead = (key: string): string => HK_TOTAL_COLS.find((x) => x[0] === key)?.[2] || hkColLabel(key);

/**
 * The headings after the user typed `text` for `key`: a text equal to the default (no case, no accents) or an empty one
 * removes the key, so nothing is stored for a column that did not change.
 */
export function withHead(heads: Record<string, string>, key: string, text: string): Record<string, string> {
  const t = clean(text, HK_HEAD_MAX);
  const { [key]: _gone, ...rest } = heads;
  return !t || itemKey(t) === itemKey(defaultHead(key)) || !HK_HEAD_KEYS.includes(key) ? rest : { ...rest, [key]: t };
}

/** What the name functions need of the settings. */
export interface HeadIn {
  lists?: UserLists;
  hkai?: HkaiSettings;
}
/** The name of a column with the user's heading first (an own column, a column with no group, a total, a column of the form). */
export const hkColLabelS = (key: string, st: HeadIn): string =>
  hkHeadsOf(st.hkai)[key] ||
  hkInfoColsOf(st.lists).find((x) => x.key === key)?.name ||
  HK_TOTAL_COLS.find((x) => x[0] === key)?.[2] ||
  hkColLabel(key, st.lists);
/** The short name of a column for a table, with the user's heading first. */
export const hkColShortS = (key: string, st: HeadIn): string => {
  const info = hkInfoColsOf(st.lists).find((x) => x.key === key);
  if (info) return info.short || info.name;
  return hkHeadsOf(st.hkai)[key] || HK_TOTAL_COLS.find((x) => x[0] === key)?.[1] || hkColShortOf(key, st.lists);
};
