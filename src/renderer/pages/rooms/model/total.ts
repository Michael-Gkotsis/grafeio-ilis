// «Θάλαμοι» of several offices: the sides that show, the lines of the table and the people with no bed.
//
// Purpose: `totalView` (soldiers, στελέχη or both), `officeCovers` (the table of each office), `totalTable` (one line for
//   each office = it and everything under it, opened: its θάλαμοι, then the offices under it), `totalNoBed`.
// Does NOT: count a θάλαμος (model/cover.ts on the state of ONE office, core/rooms/offices.ts) or draw.
// Owner layer: renderer/pages/rooms (pure). Why: `coverageOf` on the joined state itself would mix the room numbers of
//   the offices, so everything here is counted office by office.
// Covering test: test/rooms-total.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { ONLY_IT, type OfficeNode, nodeIds, subOf } from '../../../../core/org';
import type { OfficeState } from '../../../../core/outs/homeStates';
import { type Kinds, viewOf } from './kinds';
import { type CoverLine, type CoverTable, type Kind, addLines, coverTable } from './cover';
import { noBedRows, type NoBedRow } from './overview';

/** The sides that some office has, cut by the switch `pick`; `choice` = both have, so the switch shows. */
export function totalView(offices: OfficeState[], pick: string): { kinds: Kinds; choice: boolean } {
  const views = offices.map((o) => viewOf(o.state, '').kinds);
  const s = views.some((k) => k.s);
  const c = views.some((k) => k.c);
  const choice = s && c;
  return { kinds: { s: s && !(choice && pick === 'c'), c: c && !(choice && pick === 's') }, choice };
}

/** The table of one office and whether it drew a θάλαμο at all (of the side that shows). */
export interface OfficeCover {
  table: CoverTable;
  drawn: boolean;
}

export function officeCovers(offices: OfficeState[], day: ISODate, kind: Kind): Map<string, OfficeCover> {
  return new Map(
    offices.map((o) => {
      const drawn = (o.state.roomPlans ?? []).some((p) => !kind || p.kind === kind);
      return [o.id, { table: coverTable(o.state, day, { kind }), drawn }];
    }),
  );
}

/** One line of the table of a total. `to` = the scope a press on the name shows (null = the own office). */
export interface TotalLine {
  key: string;
  depth: number;
  line: CoverLine;
  to: string | null;
  /** A θάλαμος: `line.open` is the θάλαμος that `to` opens. */
  room?: true;
  /** An office with offices or θάλαμοι under it. */
  twist?: 'open' | 'closed';
}

const roomLines = (id: string, cover: OfficeCover, to: string | null, depth: number): TotalLine[] =>
  cover.drawn
    ? cover.table.sections.flatMap((x) =>
        x.lines.map((line): TotalLine => ({ key: id + ':' + line.key, depth, line, to, room: true })),
      )
    : [];

function linesOf(
  n: OfficeNode,
  covers: Map<string, OfficeCover>,
  depth: number,
  open: ReadonlySet<string>,
): TotalLine[] {
  const ids = nodeIds(n).filter((id) => covers.has(id));
  if (!ids.length) return [];
  const under = n.below.filter((c) => nodeIds(c).some((id) => covers.has(id)));
  const own = covers.get(n.id);
  const mine = own?.drawn ? own : undefined;
  const sum = addLines(
    n.id,
    n.only ? n.name + ONLY_IT : n.name,
    ids.map((id) => covers.get(id)!.table.total),
  );
  const line = { ...sum, drawn: ids.some((id) => covers.get(id)!.drawn) };
  const opened = open.has(n.id);
  const head: TotalLine = {
    key: n.id,
    depth,
    line,
    to: n.self ? null : under.length ? subOf(n.id) : n.id,
    ...((under.length || mine) && { twist: opened ? 'open' : 'closed' }),
  };
  if (head.twist !== 'open') return [head];
  const rooms = mine ? roomLines(n.id, mine, n.self ? null : n.id, depth + 1) : [];
  return [head, ...rooms, ...under.flatMap((c) => linesOf(c, covers, depth + 1, open))];
}

/** The lines of the offices of `nodes` that are in `covers`, and «Σύνολο» of those lines. */
export function totalTable(nodes: OfficeNode[], covers: Map<string, OfficeCover>, open: ReadonlySet<string>) {
  const lines = nodes.flatMap((n) => linesOf(n, covers, 0, open));
  const all = [...covers.values()].map((c) => c.table.total);
  const total = { ...addLines('total', 'Σύνολο', all), drawn: true };
  return { lines, total, off: total.off > 0, hold: total.hold > 0 };
}

/** A person with no bed, with the office where he belongs. */
export type TotalNoBed = NoBedRow & { office: string };

export const totalNoBed = (offices: OfficeState[], query: string, kinds: Kinds): TotalNoBed[] =>
  offices.flatMap((o) => noBedRows(o.state, query, kinds).map((r) => ({ ...r, office: o.name })));

/** The number of the tab «Χωρίς κρεβάτι». */
export const noBedTotal = (covers: Map<string, OfficeCover>): number =>
  [...covers.values()].reduce((n, c) => n + c.table.total.noBed, 0);
