// «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ» of a total: one bold row for each office, its θάλαμοι under it, «ΣΥΝΟΛΟ».
//
// Purpose: `coverOffice` (the numbers of ONE office, so its state can be dropped) and `totalCoverTable` (the paper of
//   the offices, in the order and with the sums of the table on the screen, all lines open).
// Does NOT: read a copy (main does) or lay out a sheet (main/excelRooms.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: room numbers repeat between offices, so `coverageOf` runs once for each office and never on a joined state.
// Covering test: test/room-paper-total.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import { nodeIds, type OfficeNode } from '../org/officeNodes';
import { ONLY_IT } from '../org/scopeTree';
import { coverageOf, unroomed, type CoverCount, type CoverRow } from './coverage';
import { coverCells, coverHead, type CoverExtra, type CoverTable } from './paper';
import { tonightCount } from './tonight';

interface Line {
  name: string;
  n: CoverCount;
  drawn: boolean;
  tonight: number;
}

/** What the paper keeps of one office. `lines` = its θάλαμοι and «Χωρίς θάλαμο», empty when it drew none. */
export interface CoverOffice {
  total: CoverCount;
  tonight: number;
  drawn: boolean;
  lines: Line[];
}

const add = (list: CoverCount[]): CoverCount =>
  list.reduce((a, b) => {
    const keys = Object.keys(b) as (keyof CoverCount)[];
    return Object.fromEntries(keys.map((k) => [k, (a[k] ?? 0) + (typeof b[k] === 'number' ? b[k] : 0)])) as never;
  }, {} as CoverCount);

/** @param only - the side of the switch; undefined = soldiers and στελέχη */
export function coverOffice(s: AppState, day: ISODate, only?: 's' | 'c'): CoverOffice {
  const cover = coverageOf(s);
  const night = tonightCount(s, day);
  const inOf = (r: CoverRow) => (r.plan ? (night[r.plan]?.in ?? 0) : 0);
  const drawn = (s.roomPlans ?? []).some((p) => !only || p.kind === only);
  const lines = (['s', 'c'] as const)
    .filter((kind) => !only || kind === only)
    .flatMap((kind): Line[] => {
      const rows = cover.rows.filter((r) => r.kind === kind);
      const rest = unroomed(cover.total[kind], rows);
      return [
        ...rows.map((r) => ({ name: r.name, n: r, drawn: r.plan !== null, tonight: inOf(r) })),
        ...(rest ? [{ name: 'Χωρίς θάλαμο', n: rest, drawn: false, tonight: 0 }] : []),
      ];
    });
  const tonight = lines.reduce((n, l) => n + l.tonight, 0);
  return { total: cover.total[only ?? 'all'], tonight, drawn, lines: drawn ? lines : [] };
}

const indent = (depth: number, name: string): string => '   '.repeat(depth) + upper(name);

/**
 * @param nodes - the offices as the screen lists them (`officeNodes`)
 * @param offices - the numbers of each office that has a copy (and of the own office); the others are left out
 */
export function totalCoverTable(nodes: OfficeNode[], offices: ReadonlyMap<string, CoverOffice>): CoverTable {
  const all = [...offices.values()];
  const total = add(all.map((o) => o.total));
  const extra: CoverExtra = { hold: total.hold > 0, off: total.off > 0 };
  const empty = coverHead('', extra)
    .slice(1)
    .map(() => '');
  const rows: CoverTable['rows'] = [];
  const strong: number[] = [];
  const officeRows = (node: OfficeNode, depth: number): void => {
    const ids = nodeIds(node).filter((id) => offices.has(id));
    if (!ids.length) return;
    const group = ids.map((id) => offices.get(id)!);
    const drawn = group.some((o) => o.drawn);
    const night = group.reduce((n, o) => n + o.tonight, 0);
    const name = indent(depth, node.only ? node.name + ONLY_IT : node.name);
    strong.push(rows.length);
    rows.push([name, ...(drawn ? coverCells(add(group.map((o) => o.total)), true, extra, night) : empty)]);
    for (const line of offices.get(node.id)?.lines ?? []) {
      // «Χωρίς θάλαμο» has only its «Χωρίς» numbers
      rows.push([indent(depth + 1, line.name), ...coverCells(line.n, line.drawn, extra, line.tonight)]);
    }
    for (const child of node.below) officeRows(child, depth + 1);
  };
  for (const node of nodes) officeRows(node, 0);
  const night = all.reduce((n, o) => n + o.tonight, 0);
  return {
    head: coverHead('ΓΡΑΦΕΙΟ', extra),
    rows,
    total: ['ΣΥΝΟΛΟ', ...coverCells(total, true, extra, night)],
    strong,
  };
}
