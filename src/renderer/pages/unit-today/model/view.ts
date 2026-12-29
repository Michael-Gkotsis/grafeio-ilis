// The words and rows of «Σήμερα · Όλη η Μονάδα»: one row per office below, the late ones, the total.
//
// Purpose: `unitRows` (rows of the table), `unitTotal` (the «Σύνολο» row), `lateOffices` and `lateNote` (the sentence
//   of the banner), `officeColumn` (the word of the first column), `unitTitle`.
// Does NOT: call the api, read the clock or draw anything (the caller passes the lines of `orgRows` and today).
// Owner layer: renderer/pages/unit-today. Why: the numbers are the ones each office writes in its own ΗΚΑΙ
//   (`orgRows` = `officeRow`); this file only chooses the words, so every rule has a test without a render.
// Covering test: test/levels-all.test.ts.
import { dm } from '../../../../core/lib/dates';
import { articleAcc, articleCap, articleGen, sameTier, sumRows, tierRow, type OfficeRow, type OrgFile, type TierIn } from '../../../../core/org';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import { allName, levelNoun } from '../../../features/org-send';

/** One row of the table. `row` = null when no package came yet (the numbers stay empty). */
export interface UnitRow {
  id: string;
  name: string;
  row: OfficeRow | null;
  /** «✓ 09/12 09:05», «⚠ 05/12 10:00» (with `behind` under it) or «Δεν ήρθε ακόμα πακέτο». */
  fresh: string;
  /** «3 μέρες πίσω» (a late office), shown under the badge. */
  behind?: string;
  tone: 'ok' | 'warn' | 'bad';
  /** L5.4: the offices one step below (only on a row that has some); the numbers of this row then count them too. */
  sub?: UnitRow[];
  /** L6.3: an office with no app: numbers from its Excel form, no copy to open («Άνοιξε ›» is not drawn). */
  noApp?: true;
  /** The own office: live numbers, no package words; «Άνοιξε ›» goes to the own office. */
  self?: true;
}

/** A row to draw: `depth` 0 = a direct child, 1 = one step below it, and so on. */
export interface ShownRow {
  row: UnitRow;
  depth: number;
}

const hm = (at: string) => at.slice(11, 16);

/** The «Στοιχεία της» cell of one line. */
function freshCell(l: OrgRowLine): Pick<UnitRow, 'fresh' | 'behind' | 'tone'> {
  if (!l.last) return { fresh: 'Δεν ήρθε ακόμα πακέτο', tone: 'bad' };
  const day = dm(l.last.at.slice(0, 10));
  if (l.fresh.ok) return { fresh: '✓ ' + day + ' ' + hm(l.last.at), tone: 'ok' };
  const n = l.fresh.late;
  return {
    fresh: '⚠ ' + day + ' ' + hm(l.last.at),
    behind: n + (n === 1 ? ' μέρα' : ' μέρες') + ' πίσω',
    tone: 'warn',
  };
}

/** The rows in the order of the org file. */
export const unitRows = (lines: OrgRowLine[]): UnitRow[] =>
  lines.map((l) => ({
    id: l.office.id,
    name: l.office.name,
    // L5.4: a line with offices below shows the sum of its subtree even when its own package is missing
    row: l.self || l.last || l.sub?.length ? l.row : null,
    ...(l.self ? { self: true as const, fresh: '', tone: 'ok' as const } : freshCell(l)),
    ...(l.office.noApp && { noApp: true as const }),
    ...(l.sub?.length ? { sub: unitRows(l.sub) } : {}),
  }));

/** The rows in the order they are drawn: a row with `sub` shows its offices right under it, indented, only when its id is in `open`. */
export const shownRows = (rows: UnitRow[], open: ReadonlySet<string>, depth = 0): ShownRow[] =>
  rows.flatMap((r) => [
    { row: r, depth },
    ...(r.sub && open.has(r.id) ? shownRows(r.sub, open, depth + 1) : []),
  ]);

/** The mark of the first row of «<child> · όλο». */
export const ONLY_IT = ' (μόνο αυτό)';

/**
 * The rows of «Σήμερα» for the scope «<child> · όλο» (L5.5): the child's own numbers first («2ος Λόχος (μόνο αυτό)»), then the
 * offices one step under it, each with its subtree and ▸ (L5.4). `lines` = `orgRows(day, root)` (main gives `rootLines`).
 */
export const subUnitRows = (lines: OrgRowLine[], root: string): UnitRow[] =>
  unitRows(lines).map((r, i) =>
    // «(μόνο αυτό)» = this office alone; the word follows «γραφείο», not the user's name of it («501 Τάγμα» of a Μονάδα)
    i === 0 && r.id === root ? { ...r, name: r.name + ONLY_IT } : r,
  );

/** «Σύνολο»: only the offices that have a copy. `null` when none has (no row is drawn). */
export function unitTotal(rows: UnitRow[]): OfficeRow | null {
  const has = rows.flatMap((r) => (r.row ? [r.row] : []));
  return has.length ? sumRows(has) : null;
}

/** The first column: the noun of the tier when all offices below share one («Λόχος», «Μονάδα»), else «Μονάδα». */
export const officeColumn = (lines: OrgRowLine[]): string =>
  levelNoun(sameTier(officesBelow(lines)) ?? 40);

/** The offices below of the lines (the line of the own office is not one of them): their level gives the words. */
export const officesBelow = (lines: OrgRowLine[]): OrgRowLine['office'][] =>
  lines.filter((l) => !l.self).map((l) => l.office);

/** «Σήμερα · Όλη η Μονάδα» (the level is the own office). */
export const unitTitle = (self: TierIn): string => 'Σήμερα · ' + allName(self);

/** «Σήμερα · 2ος Λόχος · όλο» (L5.5). */
export const subTitle = (org: OrgFile, root: string): string =>
  'Σήμερα · ' + (org.children.find((c) => c.id === root)?.name ?? '') + ' · όλο';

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

