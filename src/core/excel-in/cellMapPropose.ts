// The proposals of the screen «Χάρτης…»: what the old list detection finds becomes cells the user accepts or changes.
//
// Purpose: `proposeSvc` turns the blocks of a detected service list (`detectSvc` + `matchSvc`) into proposed map cells: the
//   rank and name cells of the seats of every matched service, the cells of every state list, and the title with the day.
// Does NOT: write anything or put a cell into the map: a proposal enters the map only when the user accepts it. It makes no
//   proposal for a form the list detection cannot read (the user maps that form by hand).
// Owner layer: core/excel-in (pure).
// Why: step 2 of the template map (@decision Michael 4/12). The seat order is the order of `planSvc`, so a unit that used
//   «Αντιστοίχιση…» sees the same seats in the same rows. A seat is proposed once: a second block with the same word
//   («ΘΑΛΑΜΟΦΥΛΑΚΕΣ» two times) goes on with the seats that remain.
// Covering test: test/cell-map-screen.test.ts.
import type { Post } from '../model/duty';
import { Grid, type SheetModel } from './sheetModel';
import { ST, STATE_TARGETS, stateRows } from './listSvc';
import type { SvcBlock, SvcMatch, SvcRow, SvcSheet, SvcTarget } from './listSvc';
import type { MapSlot, MultiFields, SeatPart } from './cellMap';
import { headStates, sourceFields } from './cellMapMulti';
import { rcRef, textWithDay } from './cellMapEdit';

/** What a proposed cell holds, before its cell is known: a seat or a person of a state list, for one part of the person. */
type Make = (
  part: SeatPart,
) => { t: 'seat'; k: string; part: SeatPart } | ({ t: 'list'; state: string; i: number; part: SeatPart } & MultiFields);

/** The proposals so far: the cells by reference, the rows that have their proposal, the seats that have a row. */
interface Draft {
  grid: Grid;
  rankCol: number | null;
  nameCol: number;
  cells: Map<string, MapSlot>;
  rows: Set<number>;
  seats: Set<string>;
}

/** The cell the app would write for row `r`, column `c` (both from 0): the anchor of its merge; null on a formula. */
function writable(grid: Grid, r: number, c: number): string | null {
  const merge = grid.mergeOf(r, c);
  const anchor = merge ? { r: merge.r1, c: merge.c1 } : { r, c };
  return grid.isFormula(anchor.r, anchor.c) ? null : rcRef(anchor.r + 1, anchor.c + 1);
}

/** Proposes the name cell and the rank cell of row `r` (from 0), once per row and once per cell. */
function putRow(draft: Draft, r: number, make: Make): void {
  if (draft.rows.has(r)) return;
  draft.rows.add(r);
  const name = writable(draft.grid, r, draft.nameCol);
  if (name && !draft.cells.has(name)) draft.cells.set(name, { ref: name, ...make('name') });
  const rank = draft.rankCol != null ? writable(draft.grid, r, draft.rankCol) : null;
  if (rank && !draft.cells.has(rank)) draft.cells.set(rank, { ref: rank, ...make('rank') });
}

/** A service of the app with the blocks of the form that matched it (a service of pairs can span two blocks). */
interface Unit {
  target: SvcTarget;
  blocks: SvcBlock[];
}

/** The matched services in the order of the form; blocks of the same service of pairs go together, as in `planSvc`. */
function unitsOf(matches: SvcMatch[], targets: SvcTarget[]): Unit[] {
  return matches.reduce<Unit[]>((units, match) => {
    const sure = match.sure === 'sure' || match.sure === 'suggest' || match.sure === 'mine';
    if (!match.value || match.value === 'ignore' || !sure) return units;
    const target = targets.find((x) => x.value === match.value);
    if (!target || target.kept) return units;
    const pairs = Math.max(1, ...target.groups.map((group) => group.length)) > 1;
    const same = pairs ? units.find((unit) => unit.target.value === match.value) : undefined;
    if (same) same.blocks.push(match.block);
    else units.push({ target, blocks: [match.block] });
    return units;
  }, []);
}

/** Proposes seat `post` for `row`, unless the row has a proposal already. */
function putSeat(draft: Draft, post: Post, row: SvcRow): void {
  if (draft.rows.has(row.r)) return;
  draft.seats.add(post.k);
  putRow(draft, row.r, (part) => ({ t: 'seat', k: post.k, part }));
}

/** The seats of one service on its blocks: group i of the app on group i of the form, the rest on the spare rows. */
function proposeUnit(draft: Draft, unit: Unit): void {
  const groups = unit.target.groups
    .map((group) => group.filter((post) => !draft.seats.has(post.k)))
    .filter((group) => group.length);
  const left = groups.flatMap((group, gi) => {
    const rows = unit.blocks.flatMap((block) => (block.groups[gi] || []).map((i) => block.rows[i]));
    return group.filter((post, pi) => {
      if (rows[pi]) putSeat(draft, post, rows[pi]);
      return !rows[pi];
    });
  });
  const spare = unit.blocks.flatMap((block) =>
    block.groups.slice(groups.length).flatMap((group) => group.map((i) => block.rows[i])),
  );
  // ordered: a row takes the first seat that reaches it
  for (const [i, post] of left.slice(0, spare.length).entries()) putSeat(draft, post, spare[i]);
}

/** The cells of the state lists (hospital, attached elsewhere...): person 1, 2... top to bottom. */
function proposeStates(draft: Draft, det: SvcSheet, matches: SvcMatch[]): void {
  const lists = matches.flatMap((match) => {
    // PC.3: a heading «ΝΟΣΟΚΟΜΕΙΟ-ΕΥ» (every part a known state word) is ONE list of both states, even when the old
    // detection did not know the whole word; an answer of the user («mine», «ignored») always wins
    const heading = match.sure === 'mine' || match.sure === 'ignored' ? null : headStates(match.block.label);
    if (heading) return [{ match, source: sourceFields(heading, false, false) }];
    const single =
      match.value.startsWith(ST) &&
      STATE_TARGETS.some((target) => target.value === match.value) &&
      match.sure !== 'ignored' &&
      match.sure !== 'unknown';
    return single ? [{ match, source: { state: match.value } }] : [];
  });
  for (const { match, source } of lists) {
    const rows = stateRows(draft.grid, match.block, det.cols.label.c, det.end).filter((r) => !draft.rows.has(r));
    for (const [i, r] of rows.entries()) putRow(draft, r, (part) => ({ t: 'list', ...source, i, part }));
  }
}

/** The title «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ …»: the first cell of the title row whose text has a date. */
function proposeTitle(draft: Draft, sheet: SheetModel, titleRow: number | null): void {
  if (titleRow == null) return;
  const found = (sheet.rows[titleRow] || [])
    .map((raw, c) => ({ raw, c }))
    .flatMap(({ raw, c }) => {
      if (typeof raw !== 'string' || draft.grid.isFormula(titleRow, c)) return [];
      const text = textWithDay(raw);
      const ref = rcRef(titleRow + 1, c + 1);
      return text && !draft.cells.has(ref) ? [{ ref, text }] : [];
    })[0];
  if (found) draft.cells.set(found.ref, { ref: found.ref, t: 'text', text: found.text });
}

/**
 * The proposed cells of a detected service list.
 * @param det what `detectSvc` found on `sheet`
 * @param matches the answer of `matchSvc` (with the saved list profile, when there is one)
 * @param targets the services of the app for the phase of the form (`svcTargets`)
 * @returns one slot per proposed cell; empty when the list has no name column
 */
export function proposeSvc(sheet: SheetModel, det: SvcSheet, matches: SvcMatch[], targets: SvcTarget[]): MapSlot[] {
  const nameCol = det.cols.name.c;
  if (nameCol == null) return [];
  const draft: Draft = {
    grid: new Grid(sheet),
    rankCol: det.cols.rank.c,
    nameCol,
    cells: new Map(),
    rows: new Set(),
    seats: new Set(),
  };
  // ordered: a seat is proposed once, so a later block gets the seats that remain
  for (const unit of unitsOf(matches, targets)) proposeUnit(draft, unit);
  proposeStates(draft, det, matches);
  proposeTitle(draft, sheet, det.title);
  return [...draft.cells.values()];
}
