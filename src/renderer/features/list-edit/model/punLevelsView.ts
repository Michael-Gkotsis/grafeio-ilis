// The rows, words and command of «Πόσες μέρες δίνει κάθε διοικητής» (Καταστάσεις › Ποινές › Λίστες).
//
// Purpose: `punRows` (one row for each level of command), `punFek` (the line «Άλλαξε από το ΦΕΚ: …»), the draft of the window
//   «Άλλαξε» and `punCmd` (ONE `setSettings`, only what differs from the law is stored).
// Does NOT: draw (ui/PunLevels.tsx) or warn (core/statuses/punLevels.ts `punWarnings`).
// Owner layer: renderer/features/list-edit (pure, tested).
// Why: the same pattern as the leave rules (model/leaveRulesView.ts).
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/pun-levels.test.ts.
import type { Command } from '../../../../core/commands/types';
import type { Settings } from '../../../../core/model/settings';
import {
  lawNums,
  levelNums,
  PUN_LEVELS,
  readPunLevels,
  type PunLevelChanges,
  type PunLevelId,
  type PunNums,
  type PunTable,
} from '../../../../core/statuses/punLevels';

/** The two tables, as the switch shows them. */
export const PUN_TABLES: { value: PunTable; label: string }[] = [
  { value: 't43', label: 'Στρατιώτες, ΟΒΑ' },
  { value: 't42', label: 'Στελέχη, ΕΠΟΠ' },
];

/** The switch of the tables; with the page of the στελέχη closed it does not name them. */
export const punTables = (cadre: boolean): typeof PUN_TABLES =>
  cadre ? PUN_TABLES : PUN_TABLES.map((t) => (t.value === 't42' ? { ...t, label: 'ΕΠΟΠ' } : t));

/** The headings of the three numbers. */
export const punCols = (table: PunTable): [string, string, string] => [
  table === 't42' ? 'Περιορισμός' : 'Στέρηση εξόδου',
  'Κράτηση',
  'Φυλάκιση',
];

/** One number in the table: empty = no warning, 0 = does not give it. */
export const numText = (n: number | null): string => (n === null ? '—' : n === 0 ? 'δεν δίνει' : String(n));

const fekWord = (n: number | null): string => (n === null ? 'χωρίς αριθμό' : numText(n));

/** «Διοικητής υπομονάδας»: the level in a title or in the history. */
export const punTitle = (label: string): string => 'Διοικητής ' + label[0].toLowerCase() + label.slice(1);

export interface PunRow {
  id: PunLevelId;
  label: string;
  nums: PunNums;
  law: PunNums;
}

/** A row for each level, with the numbers of the unit. */
export const punRows = (s: Pick<Settings, 'punLevels'>, table: PunTable): PunRow[] =>
  PUN_LEVELS.map((l) => ({
    id: l.id,
    label: l.label,
    nums: levelNums(s.punLevels, table, l.id),
    law: lawNums(table, l.id),
  }));

/** What the unit changed in a row, or null. */
export function punFek(r: PunRow, table: PunTable): string | null {
  const cols = punCols(table);
  const parts = cols.flatMap((c, i) =>
    r.nums[i] === r.law[i] ? [] : [c.toLowerCase() + ' ' + fekWord(r.law[i]) + ' → ' + fekWord(r.nums[i])],
  );
  return parts.length ? 'Άλλαξε από το ΦΕΚ: ' + parts.join(' · ') : null;
}

export type PunDraft = [string, string, string];

export const punDraft = (nums: PunNums): PunDraft => nums.map((n) => (n === null ? '' : String(n))) as PunDraft;

/** The numbers of a draft, or what is wrong. */
export function numsOfDraft(d: PunDraft): { ok: true; nums: PunNums } | { ok: false; error: string } {
  const nums = d.map((v) => (v.trim() === '' ? null : Number(v.trim())));
  if (nums.some((n) => n !== null && !(Number.isInteger(n) && n >= 0 && n <= 365)))
    return { ok: false, error: 'Γράψε μέρες από 0 ως 365, ή άφησε κενό' };
  return { ok: true, nums: nums as PunNums };
}

/** ONE `setSettings` that writes a row, or takes it out when it is the law again. */
export function punCmd(s: Pick<Settings, 'punLevels'>, table: PunTable, id: PunLevelId, nums: PunNums): Command {
  const stored = readPunLevels(s.punLevels);
  const rows = { ...stored[table] };
  const law = lawNums(table, id);
  if (nums.every((n, i) => n === law[i])) delete rows[id];
  else rows[id] = nums;
  const next: PunLevelChanges = { ...stored, [table]: rows };
  if (!Object.keys(rows).length) delete next[table];
  const label = PUN_LEVELS.find((l) => l.id === id)!.label;
  return {
    t: 'setSettings',
    settings: { punLevels: Object.keys(next).length ? next : undefined },
    text: 'μέρες ποινής: ' + punTitle(label) + ' (' + PUN_TABLES.find((x) => x.value === table)!.label + ')',
  };
}
