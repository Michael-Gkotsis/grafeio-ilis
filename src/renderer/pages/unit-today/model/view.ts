// The words and rows of «Σήμερα · Όλη η Μονάδα»: one row per office below, the late ones, the total.
//
// Purpose: `unitRows` (rows of the table), `unitTotal` (the «Σύνολο» row), `lateOffices` and `lateNote` (the sentence
//   of the banner), `officeColumn` (the word of the first column), `unitTitle`.
// Does NOT: call the api, read the clock or draw anything (the caller passes the lines of `orgRows` and today).
// Owner layer: renderer/pages/unit-today. Why: the numbers are the ones each office writes in its own ΗΚΑΙ
//   (`orgRows` = `officeRow`); this file only chooses the words, so every rule has a test without a render.
// Covering test: test/levels-all.test.ts.
import { dm } from '../../../../core/lib/dates';
import { ALONE, articleAcc, articleCap, articleGen, sameTier, subtreeRows, sumRows, tierRow, type OfficeRow, type OrgFile, type TierIn } from '../../../../core/org';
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
  lines.map((l) => ({ id: l.office.id, name: l.office.name, row: l.last ? l.row : null, ...freshCell(l) }));

/**
 * The rows of «Σήμερα» for the scope «<child> · όλο» (L5.5): the child's own numbers first («2ος Λόχος μόνος του»), then every
 * office under it in tree order, each name led by «└ » once for each step under the child. `lines` = `orgRows(day, root)`.
 */
export function subUnitRows(lines: OrgRowLine[], org: OrgFile, root: string): UnitRow[] {
  const depth = new Map(subtreeRows(org, root).map((r) => [r.office.id, r.depth]));
  return unitRows(lines).map((r, i) => ({
    ...r,
    name: i === 0 && r.id === root ? r.name + ALONE[tierRow(lines[0].office).gender] : '└ '.repeat(depth.get(r.id) ?? 0) + r.name,
  }));
}

/** «Σύνολο»: only the offices that have a copy. `null` when none has (no row is drawn). */
export function unitTotal(rows: UnitRow[]): OfficeRow | null {
  const has = rows.flatMap((r) => (r.row ? [r.row] : []));
  return has.length ? sumRows(has) : null;
}

/** The first column: the noun of the tier when all offices below share one («Λόχος», «Μονάδα»), else «Μονάδα». */
export const officeColumn = (lines: OrgRowLine[]): string =>
  levelNoun(sameTier(lines.map((l) => l.office)) ?? 40);

/** «Σήμερα · Όλη η Μονάδα» (the level is the own office). */
export const unitTitle = (self: TierIn): string => 'Σήμερα · ' + allName(self);

/** «Σήμερα · 2ος Λόχος · όλο» (L5.5). */
export const subTitle = (org: OrgFile, root: string): string =>
  'Σήμερα · ' + (org.children.find((c) => c.id === root)?.name ?? '') + ' · όλο';

/** The offices that have a copy older than the reminder days (an office with no copy is shown in its row only). */
export const lateOffices = (lines: OrgRowLine[]): OrgRowLine[] => lines.filter((l) => l.last && !l.fresh.ok);

const the = (l: OrgRowLine) => articleCap(tierRow(l.office).gender) + ' ' + l.office.name;
const last = (l: OrgRowLine) => dm(l.last!.at.slice(0, 10));

/**
 * The sentence of the banner: one office has its own sentence and the button «Δες τον»; several offices are one sentence.
 * @returns null when no office is late
 */
export function lateNote(late: OrgRowLine[]): { title: string; one: OrgRowLine | null } | null {
  if (!late.length) return null;
  if (late.length === 1) {
    const l = late[0];
    const own = articleGen(tierRow(l.office).gender);
    return {
      title: the(l) + ' δεν έστειλε πακέτο από ' + last(l) + '. Τα νούμερά ' + own + ' είναι της ' + last(l) + '.',
      one: l,
    };
  }
  const list = late.map((l) => l.office.name + ' (από ' + last(l) + ')').join(', ');
  return {
    title: late.length + ' γραφεία δεν έστειλαν πακέτο: ' + list + '. Τα νούμερά τους είναι παλιότερα.',
    one: null,
  };
}

/** «Δες τον» for a company, «Δες την» for a unit. */
export const seeWord = (l: OrgRowLine): string => 'Δες ' + articleAcc(tierRow(l.office).gender);

/** L5.5: the sentence added to the panel «Διάλεξε γραφείο» when `n` copies are too many to join; `child` = a child with offices under it. */
export const tooManyText = (n: number, child: string | null): string =>
  'Είναι ' + n + ' γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο' + (child ? ' ή «' + child + ' · όλο»' : '') + '.';
