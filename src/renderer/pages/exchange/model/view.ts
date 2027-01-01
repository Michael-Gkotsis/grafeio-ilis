// The words and rows of «Ανταλλαγή» (the offices above and below, and when their packages came).
//
// Purpose: `exchangeLines` (one row per office), `gotText` (the «Ήρθε τελευταίο» cell), `takeResult` (the toast after
//   a take); L2.8: each line also has its three cells (`model/cells.ts`).
// Does NOT: call the api, draw anything or read the clock (the caller passes the lines of `orgRows`).
// Owner layer: renderer/pages/exchange. Why: the rules are testable without a render.
// Covering test: test/levels-screens.test.ts.
import { dm } from '../../../../core/lib/dates';
import { answerOf, lineWords, type NextPack, type Order, type OrgFile, type OrgLevel } from '../../../../core/org';
import type { OrgRowLine, TakeLine } from '../../../../shared/ipc/org';
import type { AppState } from '../../../../core/model/state';
import { childCells, extCell, parentCells, type Cells, type ExCell } from './cells';
import { orderCell } from './orders';

/** What the «Ήρθε τελευταίο» cell says: never, late, on time, or, for the office above, the day we last sent / not yet. */
export type Got =
  | { kind: 'unsent' }
  | { kind: 'sent'; date: string }
  | { kind: 'never' }
  | { kind: 'ok'; date: string }
  | { kind: 'late'; date: string; late: number };

/** One row of the table. `up` = the office above (it gets our package); the others are below (they send to us). */
export interface ExLine {
  id: string;
  name: string;
  level: OrgLevel;
  /** L5.1: the tier of the office when it has one (else `level` says it). */
  tier?: number;
  up: boolean;
  /** What went wrong with its file in the shared folder. */
  bad?: string;
  got: Got;
  /** L2.8: the three cells; `answerable` = a unit can write an answer for this company (it sent a package with a position). */
  cells: Cells;
  answerable: boolean;
  /** L3.5b: the cell «Εντολές» of an office below (the office above has none). */
  orders?: ExCell;
  /** L4.5: the cell «Υπηρεσίες» of an office below: its men in seats of this unit. */
  ext?: ExCell;
  /** L6.3: an office below that has no app: it sends numbers from an Excel form, gets no answer and no orders. */
  noApp?: true;
}

const sentGot = (org: OrgFile): Got =>
  org.sent && org.sent.to === org.parent?.id ? { kind: 'sent', date: org.sent.at.slice(0, 10) } : { kind: 'unsent' };

/**
 * The rows: the office above first, then every office below. The state of a child comes from its line of `orgRows`
 * (`fresh`); a child with no line (the read failed) still shows its last package from the org file.
 */
export function exchangeLines(
  org: OrgFile,
  rows: OrgRowLine[],
  next: NextPack | null = null,
  ordersOut?: readonly Order[],
  unit?: { state: AppState; today: string },
): ExLine[] {
  const byId = new Map(rows.map((r) => [r.office.id, r]));
  const up: ExLine[] = org.parent
    ? [
        {
          id: org.parent.id,
          name: org.parent.name,
          level: org.parent.level,
          ...(org.parent.tier !== undefined && { tier: org.parent.tier }),
          up: true,
          got: sentGot(org),
          cells: parentCells(org, next),
          answerable: false,
        },
      ]
    : [];
  const down = org.children.map((c, i): ExLine => {
    const at = (byId.get(c.id)?.last ?? c.last)?.at;
    const fresh = byId.get(c.id)?.fresh;
    const got: Got = !at
      ? { kind: 'never' }
      : fresh && !fresh.ok
        ? { kind: 'late', date: at.slice(0, 10), late: fresh.late }
        : { kind: 'ok', date: at.slice(0, 10) };
    const cells = childCells(c, byId.get(c.id));
    const ext = unit && !c.noApp ? extCell(unit.state, org, i, unit.today) : undefined;
    return {
      id: c.id,
      name: c.name,
      level: c.level,
      ...(c.tier !== undefined && { tier: c.tier }),
      up: false,
      got,
      cells,
      answerable: !!answerOf(c),
      ...(!c.noApp && { orders: orderCell(ordersOut, c) }),
      ...(ext && { ext }),
      ...(c.noApp && { noApp: true as const }),
    };
  });
  return [...up, ...down];
}

/** «Ποτέ», «Στάλθηκε 09/12», «✓ 09/12» or «⚠ 06/12 (3 μέρες πίσω)». */
export function gotText(g: Got): string {
  if (g.kind === 'unsent') return 'Δεν στάλθηκε ακόμα';
  if (g.kind === 'sent') return 'Στάλθηκε ' + dm(g.date);
  if (g.kind === 'never') return 'Ποτέ';
  if (g.kind === 'ok') return '✓ ' + dm(g.date);
  return '⚠ ' + dm(g.date) + ' (' + g.late + (g.late === 1 ? ' μέρα' : ' μέρες') + ' πίσω)';
}

/** What the toast after a take shows: `text` = the packages that were read, `items` = the ⚠ rows (older or refused). */
export interface TakeResult {
  tone: 'ok' | 'warn' | 'bad';
  title: string;
  text: string | undefined;
  items: string[];
}

/**
 * The toast of a take with at least one line. A package that was read (`new`) is good news and goes to `text`; only
 * the others (`old`, `refused`) are ⚠ items. Tone: `bad` if any was refused, else `ok` if any was read, else `warn`.
 */
export function takeResult(lines: TakeLine[]): TakeResult {
  const read = lines.filter((l) => l.status === 'new').map((l) => lineWords(l).text);
  const tone = lines.some((l) => l.status === 'refused') ? 'bad' : read.length ? 'ok' : 'warn';
  return {
    tone,
    title: lines.length === 1 ? 'Πακέτο' : lines.length + ' πακέτα',
    text: read.join(' ') || undefined,
    items: lines.filter((l) => l.status !== 'new').map((l) => lineWords(l).text),
  };
}
