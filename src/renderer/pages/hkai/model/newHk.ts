// The draft of the wizard «Νέα ΗΚΑΙ» (PC.6d2): a new «ΗΚΑΙ» paper made from zero, step by step. Pure rules, no React.
//
// Purpose: `NewHkDraft` (start, name, word, who, page, the `HkTableDef`), the five steps and their words, the two starts
//   (`fromZero`, `fromApp`), every change of the definition (ticks, order, rows, groups, totals), `stepProblem` /
//   `firstProblem` (what stops «Επόμενο» and the save) and `rowCounts` (today's people of each row, step 3).
// Does NOT: count the table (core/hkai/hkTable.ts), make the form (core/reports/hkForm.ts), save (newHkSave.ts) or draw.
// Owner layer: renderer/pages/hkai (model). Why: Michael 15/12 (mockups C15–C17): the user chooses; the engine counts.
// Covering test: test/pc6d2-new-hk.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { HK_NAME_MAX } from '../../../../core/reports/hkForm';
import {
  HK_T_COLS_MAX,
  HK_T_GROUPS_MAX,
  HK_T_RANKS_MAX,
  HK_T_TEXT_MAX,
  readHkTable,
  type HkTBy,
  type HkTCol,
  type HkTGroup,
  type HkTTotals,
  type HkTableDef,
} from '../../../../core/hkai/hkTableDef';
import { hkTableGrid } from '../../../../core/hkai/hkTable';
import type { HkValSrc } from '../../../../core/model/lists';
import type { AppState } from '../../../../core/model/state';
import type { RepTpl, Report } from '../../../../core/model/reportTypes';
import { hkColLabelS } from '../../../../core/people/hkInfoCols';
import { absKeysOf, hkRowsOf, kolKeysOf } from '../../../../core/people/hkRows';

/** Where the new paper starts from. «excel» closes this window and opens the «Οδηγός ΗΚΑΙ». */
export type NewStart = 'zero' | 'app' | 'excel';
/** The draft. `word` goes into the definition when the paper is made (`finalDef`). */
export interface NewHkDraft {
  start: NewStart;
  name: string;
  word: string;
  land: boolean;
  /** PC.6d3: the paper comes out INSTEAD of the app's ΗΚΑΙ (saved as `settings.hkaiOwn`), not as a second paper. */
  instead: boolean;
  def: HkTableDef;
}

/** The five steps: id and the word on the step line. */
export const NEW_STEPS = [
  { id: 'start', label: 'Αρχή' },
  { id: 'cols', label: 'Στήλες' },
  { id: 'rows', label: 'Γραμμές' },
  { id: 'totals', label: 'Σύνολα' },
  { id: 'check', label: 'Έλεγχος' },
] as const;
/** The index of the last step. */
export const NEW_LAST = NEW_STEPS.length - 1;
/** The words the user can pick for the paper; any other word is typed. */
export const NEW_WORDS = ['ΗΚΑΙ', 'ΗΚΑΛ', 'ΗΚΑΠ'];
/** The kinds of row, [kind, label of «Μία γραμμή για κάθε»]. */
export const NEW_BYS: [HkTBy, string][] = [
  ['rank', 'Βαθμό'],
  ['group', 'Ομάδα βαθμών'],
  ['room', 'Θάλαμο'],
  ['company', 'Λόχο / Ίλη'],
];

/** The title of the window. */
export const newTitle = (word: string, step: number): string =>
  'Νέα ' + (word || 'ΗΚΑΙ') + ' · Βήμα ' + (step + 1) + ' από ' + NEW_STEPS.length;
/** The question of a step (the mockup words). */
export const newQuestion = (id: string): string =>
  ({
    start: 'Από πού ξεκινάς;',
    cols: 'Ποιες στήλες έχει;',
    rows: 'Ποιες γραμμές έχει;',
    totals: 'Ομάδες και σύνολα',
    check: 'Έλεγχος',
  })[id] || '';

const stateCols = (keys: string[]): HkTCol[] => keys.filter((k) => k !== 'bl').map((col) => ({ k: 'state', col }));
/** «Από το μηδέν»: no state ticked, the total of the strength on, one row for each rank (the empty ones hidden). */
export const fromZero = (): HkTableDef => ({
  who: 'all',
  cols: [],
  rows: { by: 'rank', hideEmpty: true },
  totals: { total: true, rowSums: true },
});
/** «Από την ΗΚΑΙ της εφαρμογής»: every prevented and absent state of the unit, every total and the formulas, all the rows. */
export const fromApp = (s: AppState): HkTableDef => ({
  who: 'all',
  cols: [...stateCols(kolKeysOf(s.settings.lists)), ...stateCols(absKeysOf(s.settings.lists))],
  rows: { by: 'rank' },
  totals: { total: true, kolSum: true, absSum: true, avail: true, rowSums: true, formulas: true },
});
/** A new draft for a start; the name and the word are kept by the caller when the start changes. */
export function newDraft(
  s: AppState,
  start: NewStart,
  word: string,
  keep?: Pick<NewHkDraft, 'name' | 'land'> & { instead?: boolean },
): NewHkDraft {
  return {
    start,
    name: keep?.name ?? '',
    word,
    land: keep?.land ?? true,
    instead: keep?.instead ?? false,
    def: start === 'app' ? fromApp(s) : fromZero(),
  };
}
/**
 * The draft of a paper that is already made (edit mode): its name, word, definition and paper from the form and its template.
 * @returns null when the form has no readable `hk`
 */
export function draftOfForm(form: Report, tpl: RepTpl | undefined, instead = false): NewHkDraft | null {
  const def = readHkTable(form.hk);
  return def
    ? { start: 'zero', name: form.name, word: def.word || 'ΗΚΑΙ', land: tpl?.built?.land ?? true, instead, def }
    : null;
}
/** The back page of the app's ΗΚΑΙ on or off (PC.6d3); off removes the key, so a table with no back page stays as before. */
export function setBack(d: HkTableDef, on: boolean): HkTableDef {
  const { back: _back, ...rest } = d;
  return on ? { ...rest, back: 'app' } : rest;
}
/** The form `id` of the settings that holds a ΗΚΑΙ table, with its template; null for an unknown id or a form without `hk`. */
export function editTarget(s: AppState, id: string): { form: Report; tpl: RepTpl | undefined } | null {
  const form = (s.settings.reports || []).find((x) => x.id === id);
  if (!form || !readHkTable(form.hk)) return null;
  return { form, tpl: (s.settings.reportTpls || []).find((t) => t.id === form.tpl) };
}
/** The title of the window in edit mode: «Άλλαξε την ΗΚΑΙ · Βήμα 2 από 5». */
export const editTitle = (word: string, step: number): string =>
  'Άλλαξε την ' + (word || 'ΗΚΑΙ') + ' · Βήμα ' + (step + 1) + ' από ' + NEW_STEPS.length;

/** Does the unit have its own Excel for the ΗΚΑΙ? Then the paper cannot come out instead of it (PC.6d3). */
export const hasOwnHkFile = (s: AppState): boolean => !!s.settings.forms?.hkai?.file;

/** The definition that is stored: the draft with its word. */
export const finalDef = (d: NewHkDraft): HkTableDef => ({ ...d.def, word: d.word.trim() });

/** The prevented and absent states of the unit, [key, name] (the blank column is not one). */
export function stateChoices(s: AppState): { kol: [string, string][]; abs: [string, string][] } {
  const pick = (keys: string[]): [string, string][] =>
    keys.filter((k) => k !== 'bl').map((k) => [k, hkColLabelS(k, s.settings)]);
  return { kol: pick(kolKeysOf(s.settings.lists)), abs: pick(absKeysOf(s.settings.lists)) };
}
/** The ΗΚΑΙ rows a group may hold, in the order of the paper. */
export const rankChoices = (s: AppState): string[] => {
  const r = hkRowsOf(s.settings.lists);
  return [...r.off, ...r.nco, ...r.civ];
};

const withCols = (d: HkTableDef, cols: HkTCol[]): HkTableDef => ({ ...d, cols: cols.slice(0, HK_T_COLS_MAX) });
const sameVal = (a: HkValSrc, b: HkValSrc): boolean => JSON.stringify(a) === JSON.stringify(b);
/** Is the state a column? */
export const hasState = (d: HkTableDef, col: string): boolean => d.cols.some((c) => c.k === 'state' && c.col === col);
/** Is the value a column? */
export const hasVal = (d: HkTableDef, val: HkValSrc): boolean =>
  d.cols.some((c) => c.k === 'val' && sameVal(c.val, val));
/** Ticks or unticks a state column (a new one goes last). */
export const toggleState = (d: HkTableDef, col: string): HkTableDef =>
  withCols(
    d,
    hasState(d, col) ? d.cols.filter((c) => !(c.k === 'state' && c.col === col)) : [...d.cols, { k: 'state', col }],
  );
/** Ticks or unticks a value of the app; `head` = its heading on the paper. */
export const toggleVal = (d: HkTableDef, val: HkValSrc, head: string): HkTableDef =>
  withCols(
    d,
    hasVal(d, val)
      ? d.cols.filter((c) => !(c.k === 'val' && sameVal(c.val, val)))
      : [...d.cols, { k: 'val', val, head: head.slice(0, HK_T_TEXT_MAX) }],
  );
/** Takes the column at `i` out. */
export const dropCol = (d: HkTableDef, i: number): HkTableDef =>
  withCols(
    d,
    d.cols.filter((_, j) => j !== i),
  );
/** Moves the column at `i` one place up (`dir` -1) or down (+1) inside the list; the same table at the ends. */
export function moveCol(d: HkTableDef, i: number, dir: -1 | 1): HkTableDef {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= d.cols.length || j >= d.cols.length) return d;
  const cols = [...d.cols];
  [cols[i], cols[j]] = [cols[j], cols[i]];
  return { ...d, cols };
}
/** The rows are one for each `by`; the groups stay in the draft, so the user can come back to «Ομάδα βαθμών». */
export const setBy = (d: HkTableDef, by: HkTBy): HkTableDef => ({ ...d, rows: { ...d.rows, by } });
/** «Δείξε τους» / «Κρύψε τους» for the rows with no people. */
export const setHideEmpty = (d: HkTableDef, hide: boolean): HkTableDef => ({
  ...d,
  rows: { by: d.rows.by, ...(d.rows.groups ? { groups: d.rows.groups } : {}), ...(hide ? { hideEmpty: true } : {}) },
});
/** The groups of the rows (the rows are `by: 'group'`; the list is kept inside `rows.groups` for every kind of row). */
export const groupsOf = (d: HkTableDef): HkTGroup[] => d.rows.groups || [];
const withGroups = (d: HkTableDef, groups: HkTGroup[]): HkTableDef => ({
  ...d,
  rows: { ...d.rows, groups: groups.slice(0, HK_T_GROUPS_MAX) },
});
/** A new empty group, named «Ομάδα N». */
export const addGroup = (d: HkTableDef): HkTableDef =>
  withGroups(d, [...groupsOf(d), { name: 'Ομάδα ' + (groupsOf(d).length + 1), ranks: [] }]);
/** Changes the group `i`: its name (cut at the limit) or one row ticked or unticked. */
export function editGroup(d: HkTableDef, i: number, patch: { name?: string; rank?: string }): HkTableDef {
  return withGroups(
    d,
    groupsOf(d).map((g, j) => {
      if (j !== i) return g;
      const ranks = patch.rank
        ? g.ranks.includes(patch.rank)
          ? g.ranks.filter((r) => r !== patch.rank)
          : [...g.ranks, patch.rank].slice(0, HK_T_RANKS_MAX)
        : g.ranks;
      return { name: patch.name !== undefined ? patch.name.slice(0, HK_T_TEXT_MAX) : g.name, ranks };
    }),
  );
}
/** Takes the group `i` out. */
export const dropGroup = (d: HkTableDef, i: number): HkTableDef =>
  withGroups(
    d,
    groupsOf(d).filter((_, j) => j !== i),
  );
/** One total on or off. */
export const setTotal = (d: HkTableDef, key: keyof HkTTotals, on: boolean): HkTableDef => ({
  ...d,
  totals: { ...d.totals, [key]: on },
});

/**
 * What stops the user at a step, in Greek; '' when the step is fine.
 * @returns step 0: the word and the name; step 1: at least one column; step 2: the groups, when the rows are groups
 */
export function stepProblem(d: NewHkDraft, step: number): string {
  if (step === 0) {
    if (!d.word.trim()) return 'Γράψε τη λέξη του χαρτιού.';
    return d.name.length > HK_NAME_MAX ? 'Το όνομα έχει το πολύ ' + HK_NAME_MAX + ' γράμματα.' : '';
  }
  if (step === 1) return d.def.cols.length ? '' : 'Διάλεξε τουλάχιστον μία στήλη.';
  if (step === 2 && d.def.rows.by === 'group') {
    const gs = groupsOf(d.def);
    if (!gs.length) return 'Φτιάξε τουλάχιστον μία ομάδα.';
    const bad = gs.find((g) => !g.name.trim() || !g.ranks.length);
    return bad ? 'Κάθε ομάδα θέλει όνομα και τουλάχιστον μία γραμμή.' : '';
  }
  return '';
}
/** The first step with a problem, or null: the save is open only then (the definition must also be readable). */
export function firstProblem(d: NewHkDraft): { step: number; text: string } | null {
  for (let step = 0; step <= 2; step++) {
    const text = stepProblem(d, step);
    if (text) return { step, text };
  }
  return readHkTable(finalDef(d))
    ? null
    : { step: 1, text: 'Η ' + (d.word || 'ΗΚΑΙ') + ' δεν μπορεί να γίνει με αυτά.' };
}

/** A row of step 3: its name and the people in it today. */
export interface RowCount {
  label: string;
  n: number;
}
/** Today's people of each row of the table (every row, also the empty ones; the total rows are not rows). */
export function rowCounts(s: AppState, def: HkTableDef, day: ISODate): RowCount[] {
  const probe: HkTableDef = {
    who: def.who,
    cols: [],
    rows: { by: def.rows.by, ...(def.rows.by === 'group' ? { groups: def.rows.groups } : {}) },
    totals: { total: true },
  };
  return hkTableGrid(s, probe, day)
    .rows.filter((r) => !r.total)
    .map((r) => ({ label: r.label, n: r.cells[0] ?? 0 }));
}
