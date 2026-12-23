// Who can give how many days of a penalty: the levels of command, the two tables of the law and the warnings.
//
// Purpose: `PUN_LEVELS`, `PUN_LAW`, `levelNums` (the law with the unit's changes), `punTableOf`, `punWarnings`.
// Does NOT: block anything (only warnings), and it does not draw.
// Owner layer: core/statuses (pure: no fs, no Electron, no React).
// Why: ΠΔ 48/2022 (ΦΕΚ Α΄ 120/2022), άρθρο 42 (στελέχη, ΕΠΟΠ) and άρθρο 43 (στρατιώτες, ΟΒΑ). The order of the
//   penalties is in άρθρα 25, 26.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-levels.test.ts.
import { leaveSetOf, type LeaveSet } from '../leaves/sets';
import type { UserLists } from '../model/lists';
import type { PunLevelChanges, PunLevelId, PunNums, PunTable } from '../model/punLevels';
import type { Person } from '../model/person';
import { itemKey } from '../people/ranks';

export type { PunLevelChanges, PunLevelId, PunNums, PunTable };
/** The levels of command that punish, smallest first. */
export const PUN_LEVELS = [
  { id: 'dim', label: 'Διμοιρίας ή ουλαμού' },
  { id: 'ypo', label: 'Υπομονάδας' },
  { id: 'any', label: 'Ανεξάρτητης υπομονάδας' },
  { id: 'monk', label: 'Μονάδας (κατώτερος)' },
  { id: 'mona', label: 'Μονάδας (ανώτερος)' },
  { id: 'syg', label: 'Συγκροτήματος' },
  { id: 'tax', label: 'Ταξιαρχίας ως μεραρχίας' },
  { id: 'som', label: 'Σώματος στρατού' },
  { id: 'str', label: 'Στρατιάς' },
] as const satisfies readonly { id: PunLevelId; label: string }[];

const NONE: PunNums = [null, null, null];
/** ΠΔ 48/2022, άρθρα 42 and 43. The rows `dim` and `any` cannot be read in the official file: no numbers. */
export const PUN_LAW: Record<PunTable, Partial<Record<PunLevelId, PunNums>>> = {
  t42: {
    ypo: [6, 4, 0],
    monk: [20, 10, 4],
    mona: [25, 15, 8],
    syg: [30, 20, 10],
    tax: [40, 30, 20],
    som: [50, 40, 30],
    str: [60, 50, 40],
  },
  t43: {
    ypo: [4, 8, 4],
    monk: [5, 15, 10],
    mona: [5, 20, 15],
    syg: [0, 30, 20],
    tax: [0, 40, 30],
    som: [0, 50, 40],
    str: [0, 50, 40],
  },
};

/** The numbers of the law for a level; no numbers = [null, null, null]. */
export const lawNums = (table: PunTable, level: PunLevelId): PunNums => PUN_LAW[table][level] ?? NONE;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

/** Reads `Settings.punLevels` from anything; never throws, drops what it does not know. */
export function readPunLevels(v: unknown): PunLevelChanges {
  const out: PunLevelChanges = {};
  if (!v || typeof v !== 'object') return out;
  for (const table of ['t42', 't43'] as const) {
    const rows = (v as Record<string, unknown>)[table];
    if (!rows || typeof rows !== 'object') continue;
    for (const { id } of PUN_LEVELS) {
      const r = (rows as Record<string, unknown>)[id];
      if (Array.isArray(r)) out[table] = { ...out[table], [id]: [num(r[0]), num(r[1]), num(r[2])] };
    }
  }
  return out;
}

/** The numbers the unit uses: its own row, else the law. */
export const levelNums = (changes: unknown, table: PunTable, level: PunLevelId): PunNums =>
  readPunLevels(changes)[table]?.[level] ?? lawNums(table, level);

/** The level of an id, or undefined (empty, or an id of another version). */
export const punLevel = (id: string | undefined) => PUN_LEVELS.find((l) => l.id === id);

const DEPRIVATION = itemKey('Στέρηση εξόδου');
// The kinds of the law: key -> the column in table 42 / 43 (-1 = the category does not have it), article and accusative.
const KINDS: Record<string, { cols: [number, number]; subject: string; acc: string }> = {
  [itemKey('Περιορισμός')]: { cols: [0, -1], subject: 'Ο περιορισμός', acc: 'περιορισμό' },
  [DEPRIVATION]: { cols: [-1, 0], subject: 'Η στέρηση εξόδου', acc: 'στέρηση εξόδου' },
  [itemKey('Κράτηση')]: { cols: [1, 1], subject: 'Η κράτηση', acc: 'κράτηση' },
  [itemKey('Φυλάκιση')]: { cols: [2, 2], subject: 'Η φυλάκιση', acc: 'φυλάκιση' },
};

/** Who is punished, for the tables and the words of the warnings. */
export type PunGroup = 'str' | 'epop' | 'oba' | 'cadre';
const GROUPS: Record<PunGroup, { table: PunTable; word: string }> = {
  str: { table: 't43', word: 'στρατιώτη' },
  epop: { table: 't42', word: 'ΕΠΟΠ' },
  oba: { table: 't43', word: 'ΟΒΑ' },
  cadre: { table: 't42', word: 'στέλεχος' },
};
const BY_SET: Record<LeaveSet, PunGroup> = { con: 'str', pro: 'epop', oba: 'oba' };

/** The group of a soldier (his leave rules, `leaveSetOf`). */
export const soldierGroup = (p: Pick<Person, 'rank' | 'origin' | 'leaveSet'>, lists?: UserLists): PunGroup =>
  BY_SET[leaveSetOf(p, lists)];
/** The group of a cadre member: table 43 only for the origin ΟΒΑ, else table 42. */
export const cadreGroup = (c: { rank?: string; origin?: string }, lists?: UserLists): PunGroup =>
  leaveSetOf(c, lists) === 'oba' ? 'oba' : 'cadre';

const dayWords = (n: number): string => (n === 1 ? '1 μέρα' : n + ' μέρες');

/**
 * The soft lines of one penalty for the groups of its people: the kind a category does not have, else (when a level of
 * command is chosen) the days over what it gives. Own kinds and «Επίπληξη» give nothing.
 */
export function punWarnings(
  changes: unknown,
  pun: { kind?: string; days: number; level?: string },
  groups: PunGroup[],
): string[] {
  const k = KINDS[itemKey(pun.kind || '')];
  if (!k) return [];
  const level = punLevel(pun.level);
  return [...new Set(groups)].flatMap((g) => {
    const { table, word } = GROUPS[g];
    const col = k.cols[table === 't42' ? 0 : 1];
    if (col < 0) return [k.subject + ' δεν είναι ποινή για ' + word + '.'];
    const max = level ? levelNums(changes, table, level.id)[col] : null;
    if (max === null || pun.days <= max) return [];
    if (!max) return ['Δεν δίνει ' + k.acc + ' σε ' + word + '.'];
    return ['Για ' + word + ' δίνει ως ' + dayWords(max) + ' ' + k.acc + '. Εδώ είναι ' + pun.days + '.'];
  });
}

/** True for the three kinds of a table: with a level chosen its warning takes the place of the old «πάνω από N». */
export const inPunTable = (kind: string | undefined): boolean => !!KINDS[itemKey(kind || '')];
