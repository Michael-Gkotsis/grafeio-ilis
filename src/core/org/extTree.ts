// The unit's seats over every level below (L5.6): what goes down to a child, and what a middle office does with it.
//
// Purpose: `extTree` (the seats of a child AND of every office below it, the deeper ones marked `o`), `splitExt` (a middle
//   office splits an answer into the rows it counts itself and the rows that belong to each child's subtree), `withExtDown`
//   (the children with their forwarded rows), `extToChild` (the whole payload this office writes to one child: its own seats
//   plus the rows forwarded from above).
// Does NOT: read or write files (main), run a command, or count a row in a duty log (`planExt` of extSeats.ts does, for the
//   rows without `o`).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: a unit can put a platoon soldier on its seat. The seat travels down the same files, step by step: the middle office
//   never writes it in its own data (it is not its soldier), it keeps it in `ChildOffice.extDown` and passes it on, and the
//   platoon takes it with the same `takeExt` as a company. With no `below` no row has `o` and nothing here changes a byte.
// @decision Michael 17/12: the platoon counts the seat like «Από τη Μονάδα» (L4.5); the middle office counts only its own men.
// Covering test: test/levels-duties-tree.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { extRows } from './extSeats';
import type { ExtPayload, ExtSeat } from './extTypes';
import { slotOf } from './slots';
import { subtreeOf } from './treeSums';
import type { ChildOffice, OrgFile } from './types';

/**
 * The seats of `s.guards` in `from`…`to` held by men of the child `childId` (its own ids, no `o`) followed by those of every
 * office below it (their own ids, `o` = the office id). Offices with no slot are skipped. Sorted like `extRows` inside each office.
 * @param unitName - the name of this office, put after the label.
 */
export function extTree(
  org: OrgFile,
  s: AppState,
  childId: string,
  unitName: string,
  from: ISODate,
  to: ISODate,
): ExtSeat[] {
  const slot = slotOf(org, childId);
  if (slot === null) return [];
  const deep = subtreeOf(org, childId).flatMap((b) => {
    const k = slotOf(org, b.id);
    return k === null ? [] : extRows(s, k, unitName, from, to).map((r): ExtSeat => ({ ...r, o: b.id }));
  });
  return [...extRows(s, slot, unitName, from, to), ...deep];
}

/** The rows an answer from above gives this office, split: `own` (counted here, `o` removed) and `down` (for each child that leads to the office of the row). */
export interface ExtSplit {
  own: ExtPayload;
  down: Record<string, ExtPayload>;
}

const without = ({ o: _o, ...rest }: ExtSeat): ExtSeat => rest;

/**
 * Splits an answer's `ext` for the office `org`; `sender` = the id of the office that wrote the answer: a row passed down gets
 * `u` = that id when it has none, so the office below knows whose seat it is. A row with no `o`, or with `o` = this office, is its own. A row whose `o` is a
 * child or an office below a child goes to that child (the `o` is dropped when it is the child itself); a row for an unknown
 * office is dropped. With no row marked `o` the same payload comes back as `own` (a flat office is unchanged).
 */
export function splitExt(org: OrgFile, ext: ExtPayload, sender: string): ExtSplit {
  if (!ext.rows.some((r) => r.o !== undefined)) return { own: ext, down: {} };
  const route = new Map(
    org.children.flatMap((c) => [[c.id, c.id] as const, ...subtreeOf(org, c.id).map((b) => [b.id, c.id] as const)]),
  );
  const isOwn = (r: ExtSeat) => r.o === undefined || r.o === org.self.id;
  const own = ext.rows.filter(isOwn).map(without);
  const sent = ext.rows
    .filter((r) => !isOwn(r))
    .flatMap((r) => {
      const via = route.get(r.o as string);
      const row = { ...(via === r.o ? without(r) : r), u: r.u ?? sender };
      return via === undefined ? [] : [{ via, row }];
    });
  const down = Object.fromEntries(
    [...new Set(sent.map((x) => x.via))].map((via) => [
      via,
      { from: ext.from, to: ext.to, rows: sent.filter((x) => x.via === via).map((x) => x.row) },
    ]),
  );
  return { own: { from: ext.from, to: ext.to, rows: own }, down };
}

/** `children` with `extDown` set from `down` for every child (a child with no rows loses it). The same `org` when nothing changes. */
export function withExtDown(org: OrgFile, down: Record<string, ExtPayload>): OrgFile {
  let changed = false;
  const children = org.children.map((c): ChildOffice => {
    const next = down[c.id]?.rows.length ? down[c.id] : undefined;
    if (JSON.stringify(next) === JSON.stringify(c.extDown)) return c;
    changed = true;
    const { extDown: _old, ...rest } = c;
    return next ? { ...rest, extDown: next } : rest;
  });
  return changed ? { ...org, children } : org;
}

/**
 * The payload this office writes to the child `childId` for the window `from`…`to`: the seats of its own state for the child and
 * every office below it, then the rows forwarded from above (`extDown`, kept as they came). With no `below` and no forwarded rows
 * it is exactly `extRows` of the child. undefined for an unknown child or one with no slot.
 */
export function extToChild(
  org: OrgFile,
  s: AppState,
  childId: string,
  from: ISODate,
  to: ISODate,
): ExtPayload | undefined {
  const child = org.children.find((c) => c.id === childId);
  if (!child || slotOf(org, childId) === null) return undefined;
  const mine = extTree(org, s, childId, org.self.name, from, to);
  const fwd = child.extDown;
  if (!fwd) return { from, to, rows: mine };
  return { from: fwd.from < from ? fwd.from : from, to: fwd.to > to ? fwd.to : to, rows: [...mine, ...fwd.rows] };
}
