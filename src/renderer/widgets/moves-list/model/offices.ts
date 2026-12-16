// The block «Μεταξύ γραφείων» of «Κινήσεις» (L3.7): the moves of soldiers between two offices below, one line for each move. Pure.
//
// Purpose: `officeMoveRows` (the two orders that share a `move` id become ONE row: «ΣΤΡ ΠΑΠΑΣ Γ. · 1ος Λόχος → 3ος Λόχος · Μετάθεση
//   από 17/12 · περιμένει»), `OFFICES_TITLE`, `OFFICES_EMPTY`.
// Does NOT: send or take back an order (the screen «Ανταλλαγή» does), read the store or draw.
// Owner layer: renderer/widgets/moves-list. Why: the unit moves a man with two orders; the list must say it once and say when both are done.
// Covering test: test/levels-office-move-ui.test.ts.
import { dm } from '../../../../core/lib/dates';
import type { ChildOffice, Order } from '../../../../core/org';

/** The title of the block. */
export const OFFICES_TITLE = 'Μεταξύ γραφείων';

/** One row of the block. `state`: both orders done = `done`; one that failed = `bad`; else `wait`. */
export interface OfficeMoveRow {
  /** The shared `move` id. */
  key: string;
  /** «ΣΤΡ ΠΑΠΑΣ Γ.». */
  who: string;
  from: string;
  to: string;
  /** «Μετάθεση από 17/12» / «Απόσπαση από 17/12 έως 20/12». */
  what: string;
  state: 'wait' | 'done' | 'bad';
  /** «περιμένει» / «έγινε» / «δεν έγινε: αιτία». */
  stateText: string;
  /** ISODate of the move, for the order of the rows (newest first). */
  on: string;
}

interface Arrive {
  t: 'arriveFrom';
  person: { rank?: string; last?: string; first?: string };
  on: string;
  fromName: string;
  seconded?: { to?: string };
}
const isArrive = (c: { t: string }): c is Arrive => c.t === 'arriveFrom';

const whoOf = (p: Arrive['person']): string =>
  [p.rank, p.last, p.first ? p.first.charAt(0) + '.' : ''].filter(Boolean).join(' ');

/** «Μετάθεση από 17/12» / «Απόσπαση από 17/12 έως 20/12» / «Απόσπαση από 17/12». */
export const whatText = (a: Pick<Arrive, 'on' | 'seconded'>): string =>
  a.seconded
    ? 'Απόσπαση από ' + dm(a.on) + (a.seconded.to ? ' έως ' + dm(a.seconded.to) : '')
    : 'Μετάθεση από ' + dm(a.on);

/**
 * The rows: only orders with a `move` id and an `arriveFrom` order (it holds the man, the day and the two names). Newest day first.
 * An order is done when its id is in `ordersDone` of its office; it failed when the office wrote it in `ordersBad`.
 */
export function officeMoveRows(
  orders: readonly Order[] | undefined,
  children: readonly ChildOffice[],
): OfficeMoveRow[] {
  const byMove = new Map<string, Order[]>();
  for (const o of orders ?? []) if (o.move) byMove.set(o.move, [...(byMove.get(o.move) ?? []), o]);
  const rows: OfficeMoveRow[] = [];
  for (const [key, list] of byMove) {
    const arrive = list.find((o) => isArrive(o.cmd));
    if (!arrive || !isArrive(arrive.cmd)) continue;
    const a = arrive.cmd;
    const states = list.map((o) => {
      const child = children.find((c) => c.id === o.to);
      const bad = child?.ordersBad?.find((b) => b.id === o.id);
      return bad ? { bad: bad.why || '' } : { done: !!child?.ordersDone?.includes(o.id) };
    });
    const failed = states.find((x): x is { bad: string } => 'bad' in x);
    const done = states.length === 2 && states.every((x) => 'done' in x && x.done);
    rows.push({
      key,
      who: whoOf(a.person),
      from: a.fromName,
      to: arrive.toName,
      what: whatText(a),
      on: a.on,
      state: failed ? 'bad' : done ? 'done' : 'wait',
      stateText: failed ? 'δεν έγινε' + (failed.bad ? ': ' + failed.bad : '') : done ? 'έγινε' : 'περιμένει',
    });
  }
  return rows.sort((x, y) => y.on.localeCompare(x.on) || x.key.localeCompare(y.key));
}

/** The line of a row, as one text. */
export const officeMoveLine = (r: OfficeMoveRow): string =>
  [r.who, r.from + ' → ' + r.to, r.what, r.stateText].join(' · ');
