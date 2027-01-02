// The cadre ranks in groups for the dropdowns, the spelling of the list, and the order of the Excel dropdown.
//
// Purpose: `rankGroups` (officers, NCOs and ΕΠΟΠ, by selection, old ranks, own ranks), `listSpelling` (a rank
//   typed with another mark or in full words is stored as the list writes it) and `rankDropdown` (the ranks in use
//   first, so the 250 characters of an Excel list do not cut them).
// Does NOT: draw anything, change a list or decide the ΗΚΑΙ row (hkRows.ts).
// Owner layer: core/people (no fs, no Electron, no React).
// Why: one place says which group a rank is in; ranks.ts is at the size limit.
// Covering test: test/ranks-2027.test.ts.
import type { UserLists } from '../model/lists';
import { NEW_CADRE_RANKS, NEW_RANKS, shortRank } from './rankNames';
import { itemKey, listRows } from './ranks';

/** One group of a rank dropdown. */
export interface RankGroup {
  label: string;
  options: string[];
}

const classOf = (...steps: string[]) => steps.flatMap((s) => [s + ' Α΄', s + ' Β΄']);
// highest first in every group; one rank stands in one group only
const GROUPS: [string, string[]][] = [
  ['Αξιωματικοί', ['ΤΧΗΣ', 'ΕΠΛΧΟΣ', 'ΛΓΟΣ', 'ΙΛΧΟΣ', 'ΥΠΛΓΟΣ', 'ΥΠΛΧΟΣ', 'ΑΝΘΛΓΟΣ', 'ΑΝΘΛΧΟΣ', 'ΔΕΑ']],
  // one group: a permanent NCO and an ΕΠΟΠ can both be ΕΠΛΧΙΑΣ Α΄ / Β΄
  ['Υπαξιωματικοί και ΕΠΟΠ', [...classOf('ΑΝΘΣΤΗΣ', 'ΑΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΔΝΕΑΣ'), 'ΣΤΡ']],
  [
    'Με επιλογή',
    ['ΑΝΘΣΤΗΣ', 'ΑΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΛΧΙΑΣ'].flatMap((step) =>
      NEW_RANKS.filter((r) => r.selection && r.step === step)
        .map((r) => r.name)
        .reverse(),
    ),
  ],
  ['Παλιοί βαθμοί', ['ΑΝΘΣΤΗΣ', 'ΑΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΛΧΙΑΣ', 'ΔΝΕΑΣ']],
];
const OWN_GROUP = 'Δικοί σου βαθμοί';

/**
 * The given rank options in groups. Inside a group the order is highest first; ranks the app does not have keep their
 * given order in the last group. A group with no rank is left out.
 */
export function rankGroups(options: readonly string[]): RankGroup[] {
  const byKey = new Map(options.map((o) => [itemKey(o), o]));
  const known = new Set(GROUPS.flatMap(([, names]) => names.map(itemKey)));
  const groups = GROUPS.map(([label, names]) => ({
    label,
    options: names.flatMap((n) => byKey.get(itemKey(n)) ?? []),
  }));
  groups.push({ label: OWN_GROUP, options: options.filter((o) => !known.has(itemKey(o))) });
  return groups.filter((g) => g.options.length);
}

// key → the name the list writes, kept for each stored list: «Σήμερα» asks it once for every man
const spellIdx = new WeakMap<object, Map<string, string>>();
const NO_RANKS = {};
function spellings(lists: UserLists | undefined): Map<string, string> {
  const at = lists?.cadreRanks || NO_RANKS;
  const known = spellIdx.get(at);
  if (known) return known;
  // reversed: of two names with the same key the first row of the list wins
  const names = new Map(
    listRows(lists, 'cadreRanks')
      .reverse()
      .map((r) => [itemKey(r.name), r.name]),
  );
  spellIdx.set(at, names);
  return names;
}

/**
 * The rank as the list «Βαθμοί στελεχών» writes it (hidden ranks too): another mark after the class letter or the full
 * words «Αρχιλοχίας Α΄ Τάξης» give the list's name. A rank that is not in the list is returned as it is.
 */
export function listSpelling(lists: UserLists | undefined, rank: string): string {
  const key = itemKey(rank);
  if (!key) return rank;
  const short = shortRank(key);
  const want = short ? itemKey(short) : key;
  return spellings(lists).get(want) ?? short ?? rank;
}

/**
 * The ranks of an Excel dropdown in the order they are kept when the list is too long: the ranks the column already
 * has (in the order of the list, unknown ones after), then the ranks that were there before 2027, then the new ones.
 */
export function rankDropdown(base: readonly string[], seen: readonly string[]): string[] {
  const used = new Set(seen.map(itemKey));
  const isNew = new Set(NEW_CADRE_RANKS.map(itemKey));
  const listed = new Set(base.map(itemKey));
  const inUse = base.filter((b) => used.has(itemKey(b)));
  const unknown = seen.filter((v) => v.trim() && !listed.has(itemKey(v)));
  const rest = base.filter((b) => !used.has(itemKey(b)));
  const old = rest.filter((b) => !isNew.has(itemKey(b)));
  return [...new Set([...inUse, ...unknown, ...old, ...rest.filter((b) => isNew.has(itemKey(b)))])];
}
