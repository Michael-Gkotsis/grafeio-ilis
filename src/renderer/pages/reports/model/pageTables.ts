// Έντυπα › form page: the tables of a form as the page sees them. The line «Πίνακες της σελίδας» under the steps (it
// shows only with two or more tables), the table the steps 1 to 3 speak about, «Όλοι με μια ματιά», and the actions
// «+ Πίνακας» and the kind of a table 2, 3… for both kinds of form (one the app makes, a file of the user).
// Purpose: `tableChips`, `lineShown`, `tablesNow`, `glanceRows`, `openTab`, `openKind`, `tabName`, `tableActions`.
// Does NOT: draw anything (ui/TablesLine.tsx, ui/steps/StepKind.tsx) or keep the tables (the page state does; a table
//   of a form the app makes is changed by model/builder.ts).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step F (plan `designs/entypa-ux-2026-12-05/sxedio.md`
//   section 4.5, picture 13): one line for the tables in place of the list of «Στήλες» and the tabs of «Ποιοι
//   μπαίνουν».
// Covering test: test/reports-tables-line.test.ts.
import type { Settings } from '../../../../core/model/settings';
import type { Dispatch, SetStateAction } from 'react';
import { pickForKind, subPick, type BuildOpts, type RepKind, type Report } from '../../../../shared/reports';
import { hasVals, type ValueTable } from '../../../../shared/values';
import { anaName } from './anaWords';
import { hkName } from './hkWords';
import { firstKind, fitStatus } from './repShown';
import { addTable, kindOf } from './builder';
import type { Mode } from './draft';
import { STEP, type FlowFacts } from './flow';
import { inspectSub, inspectTpl } from './pageInspect';
import { setKind, type PageCtx } from './pageTpl';
import { kindLbl, nGr } from './text';
import { recLabel } from '../../../../core/reports/recOffer';
import { nameFollowing, setFileTable, setTable, type Target } from '../../../../core/reports/recTable';
import type { RecOf, RecOffices } from '../../../../core/reports/recTypes';
import { recOf } from './recPage';
import { withOfficeCol, withOffices } from './recOffices';

/** The most tables with rows, and the most tables with numbers, a form holds. */
export const MAX_TABLES = 6,
  MAX_VALS = 4;

/** What the line reads from the page. */
export interface TablesIn {
  r: Report;
  mode: Mode | null;
  build: BuildOpts | null;
  /** Who and how many rows each table with rows takes (0 = the first). */
  /** `cnt` is missing for a table of many offices until main has answered. */
  tinfo: { txt: string; cnt?: number }[];
  /** The closed functions (a «ΗΚΑΙ» table says no «ΗΚΑΙ» when that is closed). */
  st?: Pick<Settings, 'hide'>;
}

const more = ({ r, mode, build }: Pick<TablesIn, 'r' | 'mode' | 'build'>) =>
  (mode === 'build' ? build?.more : r.more) || [];

// the form has only tables with numbers: its first table is not on the paper
const noRows = ({ r, mode, build }: Pick<TablesIn, 'r' | 'mode' | 'build'>): boolean =>
  mode === 'build' && !!build?.nopeople && !(build.more || []).length && hasVals(r);

/** How many tables with rows the form has (the first one counts, also when the form shows only numbers). */
export const rowTables = (a: Pick<TablesIn, 'r' | 'mode' | 'build'>): number => 1 + more(a).length;

/** The line «Πίνακες της σελίδας» shows on the steps 1 to 3 of a form with two or more tables. */
export const lineShown = (step: number, a: Pick<TablesIn, 'r' | 'mode' | 'build'>): boolean =>
  step >= STEP.kind && step <= STEP.cols && !!a.mode && rowTables(a) + (a.r.vals || []).length > 1;

/** One button of the line: a table with rows (`ti`) or a table with numbers (`vi`). */
export interface TableChip {
  key: string;
  label: string;
  ti?: number;
  vi?: number;
}

/** The name of the table `i` (0 = the first): «Από ανάλυση: …» for a table of an analysis, else its title (18 letters at most), else what it is about. */
export function tabName(a: Pick<TablesIn, 'r' | 'mode' | 'build' | 'st'>, i: number): string {
  const { r, mode, build } = a;
  const ana = i === 0 ? r.ana : r.more?.[i - 1]?.ana;
  if (ana) return anaName(ana);
  const rec = i === 0 ? r.rec : r.more?.[i - 1]?.rec;
  if (rec) return recLabel(rec.of);
  const hk = i === 0 ? r.hk : r.more?.[i - 1]?.hk;
  if (hk) return hkName(hk, i === 0 ? r.name : undefined, a.st);
  if (i === 0) return (mode === 'build' && build?.t1?.trim().slice(0, 18)) || kindLbl(r.kind);
  const t = more(a)[i - 1];
  return t?.title?.trim().slice(0, 18) || kindLbl(t?.kind || r.kind);
}

// the kind of the table `i` (0 = the first)
const tabKind = (a: Pick<TablesIn, 'r' | 'mode' | 'build'>, i: number): RepKind =>
  i === 0 ? a.r.kind : more(a)[i - 1]?.kind || a.r.kind;

// a «Κενός πίνακας» with no list has rows of the user, not people: its button shows no number
const counted = (a: Pick<TablesIn, 'r' | 'mode' | 'build'>, i: number): boolean =>
  tabKind(a, i) !== 'blank' || !!(i === 0 ? a.r.src : a.r.more?.[i - 1]?.src) || !!recOf(a.r, i);
const countOf = (a: TablesIn, i: number): string => {
  const n = counted(a, i) ? a.tinfo[i]?.cnt : undefined;
  return n === undefined ? '' : ' · ' + n;
};

/** The buttons of the line: «1 · Στρατιώτες · 42», «2 · Στελέχη · 14», then «Αριθμοί 1». */
export function tableChips(a: TablesIn): TableChip[] {
  const vals: ValueTable[] = a.r.vals || [];
  const rows = Array.from({ length: rowTables(a) }, (_, i) => ({
    key: 't' + i,
    ti: i,
    label:
      i === 0 && noRows(a)
        ? '1 · Χωρίς πίνακα ατόμων'
        : i + 1 + ' · ' + tabName(a, i) + countOf(a, i),
  }));
  return [
    ...rows,
    ...vals.map((v, i) => ({
      key: v.id,
      vi: i,
      label: 'Αριθμοί ' + (i + 1) + (v.title?.trim() ? ' · ' + v.title.trim().slice(0, 14) : ''),
    })),
  ];
}

/** «Όλοι με μια ματιά»: one sentence for each table of the form. */
export function glanceRows(a: TablesIn): string[] {
  const vals: ValueTable[] = a.r.vals || [];
  return [
    ...Array.from({ length: rowTables(a) }, (_, i) =>
      i === 0 && noRows(a)
        ? '1 · Χωρίς πίνακα ατόμων'
        : i +
          1 +
          ' · ' +
          tabName(a, i) +
          ': ' +
          (a.tinfo[i]?.txt || '') +
          countOf(a, i),
    ),
    ...vals.map(
      (v, i) => 'Αριθμοί ' + (i + 1) + (v.title?.trim() ? ' · ' + v.title.trim() : '') + ': ' + nGr(v.rows.length),
    ),
  ];
}

/** «Τώρα έχει έναν πίνακα», «Τώρα έχει 2 πίνακες και 1 πίνακα με αριθμούς». */
export function tablesNow(a: Pick<TablesIn, 'r' | 'mode' | 'build'>): string {
  const n = noRows(a) ? 0 : rowTables(a);
  const v = (a.r.vals || []).length;
  const rows = n === 1 ? 'έναν πίνακα' : n + ' πίνακες';
  const nums = v === 1 ? 'έναν πίνακα με αριθμούς' : v + ' πίνακες με αριθμούς';
  return 'Τώρα έχει ' + (n && v ? rows + ' και ' + nums : v ? 'μόνο ' + nums : rows) + '.';
}

/**
 * The table the steps 1 to 3 speak about (`FlowFacts.tab`), when the form has two or more tables with rows; `cti` =
 * the open table from 0.
 */
export function openTab(a: Pick<TablesIn, 'r' | 'mode' | 'build'>, cti: number): FlowFacts['tab'] {
  if (rowTables(a) < 2) return undefined;
  const cols = cti === 0 ? (a.mode === 'build' ? a.build?.cols : a.r.cols) : more(a)[cti - 1]?.cols;
  const ana = cti === 0 ? a.r.ana : a.r.more?.[cti - 1]?.ana;
  const rec = cti === 0 ? a.r.rec : a.r.more?.[cti - 1]?.rec;
  return {
    n: cti + 1,
    kind: tabKind(a, cti),
    cols: (cols || []).length,
    ...(ana ? { ana: true } : {}),
    ...(rec ? { rec } : {}),
  };
}

/** The kind of the open table: the names of the steps follow it («Οι γραμμές» for a «Κενός πίνακας»). */
export const openKind = tabKind;

// the offices of the table `i`, and the column «Γραφείο» with them on a form the app makes
function putOffices(c: PageCtx, i: number, offices: RecOffices | undefined) {
  const { r, mode, build } = c;
  const sub = i ? r.more?.[i - 1] : undefined;
  const rec = i ? sub?.rec : r.rec;
  if (!rec) return;
  const next = withOffices(rec, offices);
  if (i) c.upd({ more: (r.more || []).map((t) => (t.id === sub!.id ? { ...t, rec: next } : t)) });
  else c.upd({ rec: next });
  if (mode !== 'build' || !build) return;
  const cols = <T extends { cols: BuildOpts['cols'] }>(t: T): T => ({
    ...t,
    cols: withOfficeCol(t.cols, rec.offices, offices),
  });
  c.setBuild(i ? { ...build, more: (build.more || []).map((t) => (t.id === sub!.id ? cols(t) : t)) } : cols(build));
}

/**
 * The actions of the page on its tables. «+ Πίνακας» of a form the app makes opens the new table on «Ποιους αφορά»;
 * with a file of the user it waits for a click on the row with the headings, on «Πού γράφει».
 */
export function tableActions(c: PageCtx, goStep: (i: number) => void) {
  const { r, mode, build, tpl } = c;
  // the tables of the form as they are put: a new «Καταστάσεις» table takes only open groups (model/repShown.ts)
  // A table whose kind did not change stays as it is.
  const fit = <T extends { id: string; kind?: RepKind }>(t: T): T =>
    r.more?.some((m) => m.id === t.id && m.kind === t.kind) ? t : fitStatus(c.state.settings, t);
  const fitted: PageCtx['upd'] = (x) => c.upd(x.more ? { ...x, more: x.more.map(fit) } : x);
  // a table of records and a list have different columns and answers: the switch is one step (core/reports/recTable)
  const switchTable = (i: number, to: Target) => {
    if (!build) return;
    const next = setTable(c.state, { r, build }, i, to);
    const more = next.r.more?.map(fit);
    // the untouched name of the form follows what its first table holds
    const follows = i === 0 && !!r.name && r.name === c.startName.current;
    const name = follows ? nameFollowing(to) : r.name;
    if (follows) c.startName.current = name;
    c.setR(i === 0 ? { ...fitStatus(c.state.settings, next.r), name } : { ...next.r, more });
    c.setBuild(next.build);
  };
  // the row of the headings: the old kind may have missed it, so the names of the new one look for it again. The row of
  // before stays when they know none
  const headFor = async (to: Target): Promise<number | undefined> => {
    const x = await window.api.repInspect(tpl!.file, to.of ? 'blank' : to.kind, r.sheet, undefined, to.of);
    return 'guessed' in x && x.guessed ? x.head : r.head;
  };
  // a file of the user: its columns are read again from the headings, as what the table now holds
  const switchFile = async (i: number, to: Target) => {
    const next = setFileTable(r, i, to);
    c.setR(i === 0 ? fitStatus(c.state.settings, next) : { ...next, more: next.more?.map(fit) });
    const kind: RepKind = to.of ? 'blank' : to.kind;
    const sub = i === 0 ? null : r.more?.[i - 1];
    if (sub) inspectSub(c, tpl!, sub.id, kind, sub.head, false, to.of);
    else if (i === 0) inspectTpl(c, tpl!, kind, r.sheet, await headFor(to), false, to.of);
  };
  return {
    /** The table `i` becomes a table of records of `of`. */
    setTableThing: (i: number, of: RecOf, many?: boolean) => {
      const now = (i ? r.more?.[i - 1] : r)?.rec;
      if (recOf(r, i) === of && !!now?.offices === !!many) return;
      if (mode === 'build') return switchTable(i, { of, many });
      if (tpl) switchFile(i, { of, many });
    },
    /** The offices the table `i` takes its rows from; a form the app makes also gets or loses the column «Γραφείο». */
    setRecOffices: (i: number, offices: RecOffices | undefined) => putOffices(c, i, offices),
    addTable: () => {
      if (mode === 'build' && build) {
        const setO = c.setBuild as Dispatch<SetStateAction<BuildOpts>>;
        const blankAs = firstKind(c.state.settings);
        addTable({ o: build, setO, more: build.more || [], r, upd: fitted, setTi: c.setTi, setVi: c.setVi, blankAs });
        goStep(STEP.kind);
        return;
      }
      goStep(STEP.cols);
      c.setVi(-1);
      c.setView('tpl');
      c.setPicking('#head:+');
    },
    /** The kind of the table `i` (0 = the first). */
    setTableKind: (i: number, kind: RepKind) => {
      if (mode === 'build' && recOf(r, i)) return switchTable(i, { kind });
      if (mode === 'upload' && tpl && recOf(r, i)) return switchFile(i, { kind });
      if (i === 0) return setKind(c, kind);
      const t = (r.more || [])[i - 1];
      if (!t || t.kind === kind) return;
      if (mode === 'build' && build) {
        const set = (x: Partial<BuildOpts>) => c.setBuild({ ...build, ...x });
        kindOf({ set, more: build.more || [], r, upd: fitted }, t.id, kind);
        return;
      }
      if (!tpl) return;
      const p = fitStatus(c.state.settings, { kind, ...pickForKind(t.kind, t.pick, t.sort, kind, c.state.ownFields) });
      c.upd({ more: (r.more || []).map((x) => (x.id === t.id ? { ...x, sort: p.sort, pick: subPick(p.pick) } : x)) });
      inspectSub(c, tpl, t.id, kind, t.head, false);
    },
  };
}
