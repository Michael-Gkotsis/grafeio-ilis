// Personnel: corrections written back to the roster «Δυναμολόγιο».
//
// Purpose: `planPeopleWrite` (the cells that changed in the app since the last read or write, the rows of new
//   soldiers, the rows to empty or delete, the Α/Α renumbering, the ranges of the formulas that grow).
// Does NOT: write the file (src/main/sources.ts does), build a new roster (newRoster.ts) or write the ΘΑΛΑΜΟΙ sheet
//   (rooms.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/model, core/people,
//   core/excel-in/peopleSnap, core/excel-in/peopleSlot, core/excel-in/writeCells, core/excel-in/rowInsert.
// Why: the sergeant keeps one roster and the app must never replace it: a correction is written only on the row of
//   the same person (by ΑΣΜ, else name and father's name), a namesake's row is left alone, and the totals below the
//   table stay where they were.
// Covering tests: test/roster-sync.test.ts, test/new-soldier.test.ts, test/insert-rows.test.ts,
//   test/personal-excel.test.ts.
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { isPersonRow } from './rosterColumns';
import type { RawSheet } from './roster';
import { PKEYS, type PKey } from '../people/personal';
import { currentEsso, essoPersonTxt } from '../esso/esso';
import { guestOf } from '../esso/guests';
import { isUnit } from '../model/mode';
import type { SourceBinding } from '../model/bindings';
import { cellText } from './cellText';
import { byNameCmp, slotOf } from './peopleSlot';
import { type PersonSnap, type PeoplePlan, personVals, syncKeys, outVal } from './peopleSnap';
import { isOutNow, outStayWarn } from './outsideMove';
import { rowIndex } from './peopleRows';
import { type RowInsert, placeRows } from './rowInsert';
import { tableRows, type TableRow } from './tableRows';
import { type WVal, same, sideBy, noRoomTxt, nameCell } from './writeCells';

/** A plan with nothing to write yet. */
const noPlan = (snap: Record<number, PersonSnap>): PeoplePlan => ({
  sets: [],
  changed: 0,
  notFound: [],
  snap: { ...snap },
  inserts: [],
  deletes: [],
  added: 0,
  cleared: 0,
  keys: [],
  grow: null,
  fresh: [],
  gone: [],
  left: [],
});
/**
 * The remembered values without the men whose row leaves for «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» and the ones who came back from it: the app
 * forgets that it wrote them (here and in `keys`), so a man who comes back gets a row again.
 */
const snapStill = (snap: Record<number, PersonSnap>, s: AppState, opts: Opts): Record<number, PersonSnap> => {
  if (!opts.outSheet) return snap;
  const still = { ...snap };
  for (const p of s.people) if (isOutNow(p) || opts.returned?.includes(p.id)) delete still[p.id];
  return still;
};
/** `returned`: the men whose row on «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» is emptied now (`backFromOut`). */
interface Opts {
  outSheet?: boolean;
  returned?: number[];
}
/**
 * Writes back to the roster what changed in the app since the last read or write (`snap`), on the row of the same
 * person.
 * Rows are not deleted: the roster stays the sergeant's list. The only exception is the «Νέος στρατιώτης» of the app:
 * he goes into a new row below the last one (`added` = the rows the app added), and if that is undone, his row is
 * emptied.
 * PR 2.3 (P-246, P-238): every man in the strength who has no row (and was not written by the app before) gets a new
 * row, also a man of a second file. `opts.outSheet`: true = the file has a sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ», so a man out of the
 * strength leaves this sheet (his row goes; `plan.gone` tells the ΘΑΛΑΜΟΙ sheet); false = it has none, so he stays and
 * the plan warns; undefined = not asked (old callers): nothing moves.
 * @see test/pr23-linked-excel.test.ts
 */
export function planPeopleWrite(
  sheet: RawSheet,
  b: SourceBinding,
  s: AppState,
  snap: Record<number, PersonSnap>,
  keys: string[] = [],
  opts: Opts = {},
): PeoplePlan {
  const plan = noPlan(snapStill(snap, s, opts));
  const scan = tableRows(sheet, b.header, b.cols);
  const { find, findOwn, written, hasRow } = rowIndex(scan.records, s.people);
  const orig: { r: number; c: number; v: WVal }[] = []; // in the rows of the sheet as it is now
  const pm = new Map(s.people.map((p) => [p.id, p]));
  for (const p of s.people) {
    const old = snap[p.id];
    if (!old || (opts.outSheet && isOutNow(p))) continue; // his row goes: no cell is written on it
    const cur = personVals(p, b);
    // an empty value clears no cell, except ΔΝ, remarks (there «no» is empty) and IBAN/ΑΜΚΑ/ΑΦΜ (cleared on the card)
    const diff = syncKeys(s).filter(
      (k) =>
        b.cols[k] != null &&
        cur[k] !== (old[k] || '') &&
        (cur[k] !== '' || PKEYS.includes(k as PKey) || ((k === 'dn' || k === 'remarks' || k === 'origin') && p.active)),
    );
    if (!diff.length) continue;
    const row = find(old) || find(cur);
    if (!row) {
      plan.notFound.push(fullName(p));
      continue;
    }
    let ch = false;
    for (const k of diff) {
      const v = outVal(k, cur, p, b);
      if (!same(row.v[k], v)) {
        orig.push({ r: row.r, c: b.cols[k], v });
        ch = true;
      }
    }
    if (ch) plan.changed++;
    plan.snap[p.id] = cur;
  }
  const people = scan.records.filter(
    (x) =>
      b.cols.last == null ||
      b.cols.first == null ||
      isPersonRow(cellText(x.v.last), cellText(x.v.first), cellText(x.v.father)),
  );
  const last = people.length ? people[people.length - 1].r : b.header;
  const blank = (r: number) => !(sheet.rows[r] || []).some((v) => cellText(v));
  // a new one who was undone (no longer in the app): the row the app gave him goes (at the end of the table it is
  // only emptied, so the totals below stay where they were)
  const dels: number[] = [];
  // the row of a man who goes: at the end of the table it is only emptied (the totals below stay), else deleted
  const dropRow = (row: TableRow) => {
    if (row.r === last && blank(row.r + 1)) {
      for (let c = scan.width[0]; c <= scan.width[1]; c++)
        if (c !== b.cols.aa && cellText((sheet.rows[row.r] || [])[c]) !== '') orig.push({ r: row.r, c, v: null });
    } else dels.push(row.r);
    plan.cleared++;
  };
  for (const id of new Set(keys.map(Number))) {
    if (pm.has(id)) {
      if (!(opts.outSheet && isOutNow(pm.get(id)!))) plan.keys.push(String(id));
      continue;
    }
    const row = snap[id] && findOwn(snap[id]);
    if (snap[id]) plan.gone.push(snap[id]);
    delete plan.snap[id];
    if (row) dropRow(row);
  }
  const leaving = s.people.filter(isOutNow).flatMap((p) => {
    const row = findOwn(personVals(p)) || (snap[p.id] && findOwn(snap[p.id]));
    return row ? [{ p, row }] : [];
  });
  if (opts.outSheet)
    for (const { p, row } of leaving) {
      plan.gone.push(personVals(p));
      plan.left.push(p.id);
      if (!dels.includes(row.r)) dropRow(row);
    }
  else if (opts.outSheet === false && leaving.length) plan.warn = [outStayWarn(leaving.length, b.sheet)];
  // new ones: every man in the strength with no row (PR 2.3); one the app wrote before (`keys`) and whose row is gone does not come back
  const wroteBefore = new Set(keys.map(Number).filter((id) => !opts.returned?.includes(id)));
  const fresh = s.people
    // the guests of a hosted ΕΣΣΟ are not in the file of the unit (Michael 29/12)
    .filter((p) => p.active && !guestOf(s.settings, p) && (p.added ? !plan.snap[p.id] : !wroteBefore.has(p.id)))
    .filter((p) => {
      const cur = personVals(p, b);
      if (!(p.added ? written(cur) : hasRow(cur))) return true;
      if (p.added) {
        plan.snap[p.id] = cur;
        plan.keys.push(String(p.id));
      }
      return false; // the sergeant already wrote him by hand
    })
    .sort(byNameCmp);
  // places: inside the table (in their room) or at the end
  const slots = new Map<number, { tpl: number; ps: Person[] }>();
  const atEnd: Person[] = [];
  // inside the table only if the new row does not cut a neighbouring table (else at the end, in an empty row if any)
  const side = (after: number) => sideBy(sheet, b, after);
  for (const p of fresh) {
    const x = slotOf(
      people.filter((y) => !dels.includes(y.r)),
      p,
      b.header,
    );
    if (!x || side(x.after)) {
      atEnd.push(p);
      continue;
    }
    const sl = slots.get(x.after) || { tpl: x.tpl, ps: [] };
    sl.ps.push(p);
    slots.set(x.after, sl);
  }
  // at the end: free rows below the last one; one empty row stays before what follows (totals, another table)
  const next = scan.records.find((x) => x.r > last)?.r ?? Infinity;
  const free = scan.free.filter((r) => r > last && r < next - 1).slice(0, atEnd.length);
  let rest = atEnd.slice(free.length);
  const ins: (RowInsert & { ps: Person[] })[] = [...slots].map(([after, x]) => ({
    after,
    n: x.ps.length,
    tpl: x.tpl,
    ps: x.ps,
  }));
  if (rest.length && side(free.length ? free[free.length - 1] : last)) {
    plan.warn = [noRoomTxt(b.sheet, rest.map(fullName))];
    rest = [];
  }
  if (rest.length)
    ins.push({
      after: free.length ? free[free.length - 1] : last,
      n: rest.length,
      tpl: people.length ? last : b.header,
      ps: rest,
    });
  ins.sort((x, y) => x.after - y.after);
  const { steps, fin, at } = placeRows(ins);
  plan.inserts = steps;
  // Α/Α: if the column counts 1, 2, 3… (almost everywhere), those below change number as the sergeant would change them
  const aaCol = b.cols.aa;
  const aaOf = (r: number) => {
    if (aaCol == null || sheet.fx?.has(r + ':' + aaCol)) return null;
    const t = cellText((sheet.rows[r] || [])[aaCol]);
    return /^\d+$/.test(t) ? Number(t) : null;
  };
  const seq =
    aaCol != null && people.length > 0 && people.filter((x, i) => aaOf(x.r) === i + 1).length >= people.length * 0.8;
  const newAbove = (r: number) =>
    ins.reduce((t, x) => t + (x.after < r ? x.n : 0), 0) + free.filter((f) => f < r).length;
  const delAbove = (r: number) => dels.filter((d) => d < r).length;
  if (seq)
    for (const x of people) {
      if (dels.includes(x.r)) continue;
      const a = aaOf(x.r);
      const d = newAbove(x.r) - delAbove(x.r);
      if (a != null && d) orig.push({ r: x.r, c: aaCol!, v: a + d });
    }
  plan.sets = orig.map((x) => ({ ...x, r: fin(x.r) }));
  // the details of the new ones
  let k = 0;
  const esso = isUnit(s.settings) ? currentEsso(s) : null;
  const put = (r: number, p: Person, aa: number | null) => {
    const cur = personVals(p, b);
    if (esso && !cur.essos) cur.essos = essoPersonTxt(esso); // a new row says the series, also for a man with none on his card
    for (const f of syncKeys(s))
      if (b.cols[f] != null && cur[f] !== '') plan.sets.push({ r, c: b.cols[f], v: outVal(f, cur, p, b) });
    if (b.cols.name != null) plan.sets.push({ r, c: b.cols.name, v: nameCell(p, b) });
    if (aa != null) plan.sets.push({ r, c: aaCol!, v: aa });
    plan.snap[p.id] = cur;
    plan.keys.push(String(p.id));
    plan.fresh.push(p.id);
    k++;
  };
  // the number of the j-th new one below row after: those above him + 1
  const aaAt = (after: number, j: number) =>
    aaCol == null
      ? null
      : seq
        ? people.filter((x) => x.r <= after && !dels.includes(x.r)).length +
          ins.reduce((t, x) => t + (x.after < after ? x.n : 0), 0) +
          free.filter((f) => f <= after).length +
          j +
          1
        : people.length + k + 1;
  const endRows: number[] = [];
  free.forEach((r, j) => {
    put(fin(r), atEnd[j], aaCol != null && cellText((sheet.rows[r] || [])[aaCol]) === '' ? aaAt(r - 1, 0) : null);
    endRows.push(fin(r));
  });
  ins.forEach((x, i) =>
    x.ps.forEach((p, j) => {
      put(at(i) + j, p, aaAt(x.after, j));
      if (x.ps === rest) endRows.push(at(i) + j);
    }),
  );
  plan.added = k;
  plan.deletes = dels.map(fin).sort((x, y) => y - x);
  const l1 = fin(last) + 1; // the last one, counted from 1
  if (people.length && endRows.length && endRows.every((r, j) => r === fin(last) + 1 + j))
    plan.grow = { from: b.header + 1, last: l1, to: l1 + endRows.length };
  return plan;
}
