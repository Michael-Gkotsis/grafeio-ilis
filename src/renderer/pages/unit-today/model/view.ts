// The words and numbers of «Σήμερα» of a total: the cells of each office, the marks, the late ones, the time of the
// packages.
//
// Purpose: `todayCells` / `todayTotal` (the columns Στρατιώτες … Διαθέσιμοι), `markOf` (late office, no package),
//   `packsText`, `noSplitNote`, `lateOffices` and `lateNote` (the sentence of the banner), `officesBelow`.
// Does NOT: call the api, read the clock or draw anything (the caller passes the lines of `orgRows` and the split).
// Owner layer: renderer/pages/unit-today. Why: the numbers are the ones each office writes in its own ΗΚΑΙ
//   (`orgRows` = `officeRow`); this file only places them and chooses the words, so every rule has a test without a render.
// Covering test: test/unit-today.test.ts.
import { dm } from '../../../../core/lib/dates';
import {
  articleAcc,
  articleCap,
  articleGen,
  articleOf,
  tierRow,
  totalRow,
  type OfficeSplit,
  type OfficeWords,
} from '../../../../core/org';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import type { Cell, OfficeValues } from '../../../widgets/office-table';

export const HEADS = ['Στρατιώτες', 'Στελέχη', 'Δύναμη', 'Κωλυόμενοι', 'Απόντες', 'Διαθέσιμοι'];
/** The column «Δύναμη»: it says if an office has people. */
export const STRENGTH = 2;

/** An office with no numbers of its soldiers and cadre (no app: only the sums of its Excel). */
const NO_SPLIT = '—';

type Split = ReadonlyMap<string, OfficeSplit>;

/** Every line with the lines of the offices under it, in the order of the tree. */
const flat = (lines: OrgRowLine[]): OrgRowLine[] => lines.flatMap((l) => [l, ...flat(l.sub ?? [])]);

/** The numbers of one office alone, or null when none came from it. */
const ownRowOf = (l: OrgRowLine) => (l.sub ? l.own : l.self || l.last ? l.row : null) ?? null;

function cellsOf(l: OrgRowLine, split: Split): Cell[] {
  const s = split.get(l.office.id);
  const people: Cell[] = l.office.noApp ? [NO_SPLIT, NO_SPLIT] : [s?.soldiers ?? '', s?.cadre ?? ''];
  const r = ownRowOf(l);
  return [...people, ...(r ? [r.total, r.kol, r.apo, r.avail] : ['', '', '', ''])];
}

/** Office id → its cells, for every line (also an office with no package: empty cells). */
export const todayCells = (lines: OrgRowLine[], split: Split): OfficeValues =>
  new Map(flat(lines).map((l) => [l.office.id, cellsOf(l, split)]));

/** Soldiers and cadre of every office the split knows, or null with none. */
export function splitTotal(split: Split): OfficeSplit | null {
  if (!split.size) return null;
  return [...split.values()].reduce((a, s) => ({ soldiers: a.soldiers + s.soldiers, cadre: a.cadre + s.cadre }), {
    soldiers: 0,
    cadre: 0,
  });
}

/** The row «Σύνολο». */
export function todayTotal(lines: OrgRowLine[], split: Split): Cell[] {
  const s = splitTotal(split);
  const r = totalRow(lines);
  return [s?.soldiers ?? '', s?.cadre ?? '', ...(r ? [r.total, r.kol, r.apo, r.avail] : ['', '', '', ''])];
}

/** The names of the offices with numbers but no soldiers / cadre of their own. */
export const noSplitNames = (lines: OrgRowLine[]): string[] =>
  flat(lines).flatMap((l) => (l.office.noApp && ownRowOf(l) ? [l.office.name] : []));

/** «Στρατιώτες και στελέχη χωρίς: 3ος Λόχος», or undefined. */
export function noSplitNote(lines: OrgRowLine[]): string | undefined {
  const names = noSplitNames(lines);
  return names.length ? 'Στρατιώτες και στελέχη χωρίς: ' + names.join(', ') : undefined;
}

const hm = (at: string) => at.slice(11, 16);

/** The mark after the name of an office: null on time and on the own office. */
export function markOf(l: OrgRowLine): { tone: 'warn' | 'bad'; text: string } | null {
  if (l.self) return null;
  if (!l.last) return { tone: 'bad', text: 'Δεν ήρθε ακόμα πακέτο' };
  if (l.fresh.ok) return null;
  const n = l.fresh.late;
  return {
    tone: 'warn',
    text: '⚠ ' + dm(l.last.at.slice(0, 10)) + ' ' + hm(l.last.at) + ' · ' + n + (n === 1 ? ' μέρα' : ' μέρες') + ' πίσω',
  };
}

/** Office id → its mark. */
export const todayMarks = (lines: OrgRowLine[]): Map<string, { tone: 'warn' | 'bad'; text: string }> =>
  new Map(
    flat(lines).flatMap((l) => {
      const m = markOf(l);
      return m ? [[l.office.id, m] as const] : [];
    }),
  );

/** The offices whose name opens nothing: no app, so there is no copy to show. */
export const closedOffices = (lines: OrgRowLine[]): Set<string> =>
  new Set(flat(lines).flatMap((l) => (l.office.noApp ? [l.office.id] : [])));

/** The direct offices below of the lines: not the own office, and in «<child> · όλο» not that child. */
export const officesBelow = (lines: OrgRowLine[], root?: string): OrgRowLine['office'][] =>
  lines.filter((l) => !l.self && l.office.id !== root).map((l) => l.office);

const stamp = (at: string) => dm(at.slice(0, 10)) + ' ' + hm(at);

/** «πακέτα 29/12 17:41», or «πακέτα 28/12 09:05 έως 29/12 17:41»; '' when no package of an office below came. */
export function packsText(lines: OrgRowLine[], root?: string): string {
  const times = lines
    .flatMap((l) => (l.self || l.office.noApp || l.office.id === root || !l.last ? [] : [l.last.at.slice(0, 16)]))
    .sort();
  if (!times.length) return '';
  const [first, last] = [times[0], times[times.length - 1]];
  return 'πακέτα ' + (first === last ? stamp(last) : stamp(first) + ' έως ' + stamp(last));
}

/** «Οι λόχοι σήμερα», «Τα γραφεία σήμερα». */
export const tableTitle = (w: OfficeWords): string => (articleOf(w.gender) === 'το' ? 'Τα ' : 'Οι ') + w.many + ' σήμερα';

/**
 * The offices that have a copy older than the reminder days (an office with no copy is shown in its row only), at any depth:
 * every office is judged by its own package (L5.4). A late office comes before the offices under it.
 */
export const lateOffices = (lines: OrgRowLine[]): OrgRowLine[] =>
  lines.flatMap((l) => [...(l.last && !l.fresh.ok ? [l] : []), ...lateOffices(l.sub ?? [])]);

/** The name of the office `l` sits under in `lines`, or '' for a direct child (or when `lines` is not given). */
function parentName(lines: readonly OrgRowLine[], l: OrgRowLine): string {
  const walk = (list: readonly OrgRowLine[], up: string): string | null => {
    for (const x of list) {
      if (x.office.id === l.office.id) return up;
      const r = walk(x.sub ?? [], x.office.name);
      if (r !== null) return r;
    }
    return null;
  };
  return walk(lines, '') ?? '';
}

const the = (l: OrgRowLine, up: string) =>
  articleCap(tierRow(l.office).gender) + ' ' + l.office.name + (up ? ' (' + up + ')' : '');
const last = (l: OrgRowLine) => dm(l.last!.at.slice(0, 10));

/**
 * The sentence of the banner: one office has its own sentence and the button «Δες τον»; several offices are one sentence.
 * An office below a child names the office it is under: «Η 2η Διμοιρία (1ος Λόχος) δεν έστειλε πακέτο από 05/12…» (L5.4).
 * @param lines the lines of `orgRows`, to find the office a late one is under; without it every office is a direct child
 * @returns null when no office is late; `one` is null for a late office that is not a direct child (the scope switch has only children)
 */
export function lateNote(
  late: OrgRowLine[],
  lines: readonly OrgRowLine[] = [],
): { title: string; one: OrgRowLine | null } | null {
  if (!late.length) return null;
  const up = (l: OrgRowLine) => parentName(lines, l);
  if (late.length === 1) {
    const l = late[0];
    const own = articleGen(tierRow(l.office).gender);
    return {
      title: the(l, up(l)) + ' δεν έστειλε πακέτο από ' + last(l) + '. Τα νούμερά ' + own + ' είναι της ' + last(l) + '.',
      one: up(l) ? null : l,
    };
  }
  const list = late.map((l) => l.office.name + (up(l) ? ' (' + up(l) + ')' : '') + ' (από ' + last(l) + ')').join(', ');
  return {
    title: late.length + ' γραφεία δεν έστειλαν πακέτο: ' + list + '. Τα νούμερά τους είναι παλιότερα.',
    one: null,
  };
}

/** «Δες τον» for a company, «Δες την» for a unit. */
export const seeWord = (l: OrgRowLine): string => 'Δες ' + articleAcc(tierRow(l.office).gender);

