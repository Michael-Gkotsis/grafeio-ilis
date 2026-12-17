// The proposals of the hours and number column of a services map (PG.2, mockup C5).
//
// Purpose: `hoursProps` = after the user put a text cell with the hours word (`{hours}`) or the seat number word
//   (`{seatNo}`) of seat X, the cells of the SAME column in the rows of the OTHER seats become yellow proposals with the
//   same text and form, each with its own seat `k`.
// Does NOT: write a cell, read a file (the old texts come as a parameter) or touch a cell that has an answer in the map.
// Owner layer: core/excel-in (pure).
// Why: a unit's form has the hours of every seat in one column; the user should say it once («Δέξου όλες»). The proposals
//   are the same objects the other proposals are, so «Δέξου», «Δέξου όλες» and «Σωστό» work with no new code.
// Covering test: test/pg2-hours-props.test.ts.
import { detectHoursForm } from './cellMapHours';
import { refRC, rcRef } from './cellMapShift';
import { cdOf } from './cellMapSources';
import type { MapSlot } from './cellMapTypes';

type TextSlot = Extract<MapSlot, { t: 'text' }>;

/** The text cell with a seat and the hours or number word that was put last, or undefined. */
const sourceOf = (add: MapSlot[]): TextSlot | undefined =>
  [...add]
    .reverse()
    .find((x): x is TextSlot => x.t === 'text' && !!x.k && /\{(hours|seatNo)\}/.test(x.text) && !x.sheet);

/** True for an old text a seat word may replace: nothing, or hours (`hours` word) or a number like «2ος» (`seatNo` word). */
function replaceable(old: string, text: string): boolean {
  const t = old.trim();
  if (!t) return true;
  return (
    (text.includes('{hours}') && detectHoursForm(t) != null) ||
    (text.includes('{seatNo}') && /^\d{1,2}\s*(ος|η|ο|ου)$/i.test(t))
  );
}

/**
 * The proposals after `add` was put. A row counts when it holds a seat cell (map cell or proposal) of a soldier seat other
 * than the source seat; its cell in the column of the source gets the proposal when it is not in the map and its old text
 * (`texts`, by cell) is empty or looks like hours or a number. Another proposal of that cell is replaced only when it is a
 * text proposal (an «Άδειο κελί» of an old text).
 * @param slots the map cells after `add`
 * @param props the open proposals
 * @returns `props` itself when nothing changes
 */
export function hoursProps(
  slots: MapSlot[],
  props: MapSlot[],
  add: MapSlot[],
  texts: Record<string, string> = {},
): MapSlot[] {
  const source = sourceOf(add);
  if (!source) return props;
  const col = refRC(source.ref).c;
  const srcRow = refRC(source.ref).r;
  const rowSeat = new Map<number, string>();
  for (const x of [...slots, ...props])
    if (x.t === 'seat' && !x.sheet && cdOf(x.k) == null && x.k !== source.k) {
      const r = refRC(x.ref).r;
      if (r !== srcRow && !rowSeat.has(r)) rowSeat.set(r, x.k);
    }
  const taken = new Set(slots.filter((x) => !x.sheet).map((x) => x.ref));
  const made = [...rowSeat].flatMap(([r, k]): MapSlot[] => {
    const ref = rcRef(r, col);
    const prop = props.find((x) => !x.sheet && x.ref === ref);
    if (taken.has(ref) || (prop && prop.t !== 'text') || !replaceable(texts[ref] ?? '', source.text)) return [];
    return [{ ...source, ref, k }];
  });
  if (!made.length) return props;
  const refs = new Set(made.map((x) => x.ref));
  return [...props.filter((x) => x.sheet || !refs.has(x.ref)), ...made];
}

/** How many proposals `hoursProps` gives (for the line under the text cell). */
export const hoursPropCount = (
  slots: MapSlot[],
  props: MapSlot[],
  add: MapSlot[],
  texts: Record<string, string> = {},
): number => hoursProps(slots, props, add, texts).filter((x) => !props.includes(x)).length;
