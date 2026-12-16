// Template map: the cells and proposals of the rows a «new service» copy made (P-152).
//
// Purpose: `copyPlan` gives, for a `copy` change made for a service (`CopyOp.svc`), the seat cells of the new rows (the
//   seats 1…n of that service, with the same parts as the seat cells of the source row) and the PROPOSALS for the texts the
//   rows brought along: the label of the source service → the label of the new one, hours «HH:MM - HH:MM» → the hours of the
//   seat, the number of the source seat → the number of the new seat. `copyHours` = the hours of a seat as the app writes them.
// Does NOT: change a file or the draft (the screen puts the plan in), or answer a text it is not sure about: that cell stays
//   orange (cellMapOld.ts, `copy`) and the user answers it.
// Owner layer: core/excel-in (pure).
// Why: copying a row for «Μαγειρεία» kept «ΟΔΗΓΟΣ ΥΠΗΡΕΣΙΑΣ», «1» and «13:00 - 13:00» on the 5 new rows and the map said it was
//   complete (sim P-152). The plan makes the usual case one button, and never writes a guess without the user's answer.
// Covering test: test/cell-map-copy-rows.test.ts.
import { upper, upperKey } from '../lib/text';
import type { AppState } from '../model/state';
import type { SvcOpt } from './cellMapEdit';
import { phasePosts } from './cellMapEdit';
import { comboFieldsOf } from './cellMapCombo';
import { rcRef, refRC, rowAfter } from './cellMapShift';
import { copyAdds, type CopyOp, type MapSlot } from './cellMapTypes';

/** The seat cells and the proposals a copy for a service makes. */
export interface CopyPlan {
  slots: MapSlot[];
  props: MapSlot[];
}

const HOURS = /^\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}$/;
const SMALL = /^\d{1,3}$/;

/** The hours of a seat as the app writes them on its own form (its first shift), or undefined when it has none. */
export function copyHours(s: AppState, phase: AppState['settings']['phase'], k: string): string | undefined {
  return phasePosts(s, phase).find((post) => post.k === k)?.slots?.[0];
}

/** What the source row is: the service of its first seat cell, the number of that seat, and the column of that cell. */
function sourceOf(slots: MapSlot[], row: number, svcs: SvcOpt[]) {
  const seat = slots
    .filter((slot) => slot.t === 'seat' && !slot.sheet && refRC(slot.ref).r === row)
    .sort((a, b) => refRC(a.ref).c - refRC(b.ref).c)[0];
  const svc = seat && seat.t === 'seat' ? svcs.find((x) => x.seats.some((y) => y.k === seat.k)) : undefined;
  const no = svc && seat && seat.t === 'seat' ? svc.seats.findIndex((y) => y.k === seat.k) + 1 : 0;
  return { svc, no, col: seat ? refRC(seat.ref).c : 0 };
}

/**
 * How many different seats of the source service the rows of one copied block hold, and the number of the first one.
 * One seat (the usual case: a seat of 1 or 2 rows) gives `size` 1 and the copy works as it always did.
 */
function seatSpan(op: CopyOp, slots: MapSlot[], svcs: SvcOpt[]): { size: number; first: number } {
  const nos = Array.from({ length: op.n }, (_, k) => sourceOf(slots, op.r + k, svcs).no).filter((no) => no > 0);
  const first = nos.length ? Math.min(...nos) : 0;
  return { size: Math.max(1, new Set(nos).size), first };
}

/**
 * The cells and proposals of the new rows of `op`.
 * @param op the copy, with `svc`
 * @param slots the cells of the draft after the change (the new rows have none)
 * @param texts the texts of the sheet after the change (the copied texts are in the new rows)
 * @param hours the hours of a seat key (`copyHours`)
 * @returns nothing when the service is not one of `svcs`
 */
export function copyPlan(
  op: CopyOp,
  slots: MapSlot[],
  texts: Record<string, string>,
  svcs: SvcOpt[],
  hours: (k: string) => string | undefined,
): CopyPlan {
  const svc = svcs.find((x) => x.value === op.svc);
  if (!svc) return { slots: [], props: [] };
  const seatCells: MapSlot[] = [];
  const props: MapSlot[] = [];
  const span = seatSpan(op, slots, svcs);
  for (let i = 0; i < copyAdds(op); i++) {
    const row = op.to + 1 + i;
    const src = rowAfter(op, op.r + (i % op.n)) as number;
    const from = sourceOf(slots, src, svcs);
    // PC.4a: rows that each hold a DIFFERENT seat of the source service (1ος, 2ος, 3ος) go to the seats in the same order
    const block = Math.floor(i / op.n) * span.size + (span.size > 1 && from.no ? from.no - span.first : 0);
    const seat = svc.seats[block];
    const mine = slots.filter((slot) => slot.t === 'seat' && !slot.sheet && refRC(slot.ref).r === src);
    const put = seat
      ? mine.flatMap((slot): MapSlot[] =>
          slot.t === 'seat' ? [{ ref: rcRef(row, refRC(slot.ref).c), t: 'seat', k: seat.k, part: slot.part, ...comboFieldsOf(slot) }] : [],
        )
      : [];
    seatCells.push(...put);
    const covered = new Set(put.map((slot) => slot.ref));
    for (const [ref, text] of Object.entries(texts)) {
      const at = refRC(ref);
      if (at.r !== row || covered.has(ref)) continue;
      const word = proposal(text.trim(), at.c, from, svc, block, seat && hours(seat.k));
      if (word != null) props.push({ ref, t: 'text', text: word });
    }
  }
  return { slots: seatCells, props };
}

/** The text a copied text becomes, or null when the app is not sure. */
function proposal(
  text: string,
  col: number,
  from: ReturnType<typeof sourceOf>,
  svc: SvcOpt,
  block: number,
  hours: string | undefined,
): string | null {
  if (from.svc && upperKey(text) === upperKey(from.svc.label)) return upper(svc.label);
  if (HOURS.test(text)) return hours || null;
  if (SMALL.test(text)) return from.no && Number(text) === from.no ? String(block + 1) : null;
  // a label left of the name cell is the label of the service
  return from.col && col < from.col ? upper(svc.label) : null;
}
