// The state of the panel «what goes here» of the screen «Χάρτης…», for the selected cells.
//
// Purpose: `usePanel` keeps the answer the user builds for the selected cells (a seat of a service, a person of a name
//   list, a text with the day, or nothing) and proposes the first answer: what the first cell has already, else the kind
//   of the last cell the user put (a list stays a list, so a list cell is two presses), the first service that still
//   lacks cells and its next free seats, and rank and name (P-154). The answer «person of a list» keeps its own choices
//   (ui/ListForm.tsx).
// Does NOT: change the draft (the caller applies the answer) or draw anything.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#585, `SelPanel`). The panel is made again for another first cell (`key`), so the first answer
//   follows the selection; picking more cells keeps what the user chose.
// Covering test: test/cell-map-screen.test.ts (the dialog flow in jsdom).
import { useEffect, useMemo, useState } from 'react';
import { columnKey, type MapSlot, type SeatPart } from '../../../../core/excel-in/cellMap';
import {
  freeSeats,
  mapCheck,
  slotAt,
  sortRefs,
  textWithDay,
  type MapModel,
  type SvcOpt,
} from '../../../../core/excel-in/cellMapEdit';
import { comboPartOf } from '../../../../core/excel-in/cellMapCombo';
import { columnCell, seatChoices } from '../../../../core/excel-in/cellMapSeats';
import { cdOf } from '../../../../core/excel-in/cellMapSources';
import { comboOfSlot, type Combo } from './combo';
import type { Draft } from './draft';

/** What the selected cells get: a person of a service seat, a person of a name list, a text, or nothing. */
export type Kind = 'svc' | 'cd' | 'state' | 'text' | 'none';

/** What `usePanel` reads. */
export interface PanelIn {
  model: Pick<MapModel, 'texts' | 'fx'>;
  svcs: SvcOpt[];
  d: Draft;
  /** The selected cells (at least one). */
  sel: string[];
  /** The Εξοδούχοι file: no service seats, the first answer is a person of a list. */
  outs?: boolean;
  /** The cadre duties of the settings (`cadreServices`); without them the answer «Υπηρεσία στελέχους» has no choice. */
  cadre?: { value: string; label: string }[];
}

/** The kind a cell with no answer opens on: the kind of the cell the user put last (a text cell is not carried over). */
const nextKind = (slots: MapSlot[], outs: boolean): Kind => {
  const last = slots[slots.length - 1];
  if (outs || last?.t === 'list') return 'state';
  return last?.t === 'seat' && cdOf(last.k) != null ? 'cd' : 'svc';
};

const kindOf = (slot: MapSlot | undefined, slots: MapSlot[], outs: boolean): Kind => {
  if (!slot) return nextKind(slots, outs);
  if (slot.t === 'seat' && cdOf(slot.k) != null) return 'cd';
  return slot.t === 'list' ? 'state' : slot.t === 'text' ? 'text' : 'svc';
};

/** The text a text cell starts with: the text with the day that the file's own text suggests, else the file's text. */
const textFor = (model: PanelIn['model'], ref: string) => textWithDay(model.texts[ref] || '') || model.texts[ref] || '';

/** The state of the panel. `refs` are the selected cells in the order they take seats. */
export function usePanel({ model, svcs, d, sel, outs = false, cadre = [] }: PanelIn) {
  const refs = sortRefs(sel);
  const first = slotAt(d.slots, refs[0]) || slotAt(d.props, refs[0]);
  const [kind, setKind] = useState<Kind>(kindOf(first, d.slots, outs));
  const svcOf = (k: string) => svcs.find((svc) => svc.seats.some((seat) => seat.k === k))?.value;
  // first choice: the service the cell has already, else the first one that still has seats without a cell
  const [svc, setSvc] = useState<string>(
    (first?.t === 'seat' && svcOf(first.k)) || mapCheck(svcs, d.slots, d.skip).noCell[0]?.value || svcs[0]?.value || '',
  );
  // the cadre duty: the one the cell has already, else the first duty with no cell, else the first of the settings
  const noCadreCell = cadre.find((duty) => !d.slots.some((slot) => slot.t === 'seat' && slot.k === duty.value));
  const [cdSvc, setCdSvc] = useState<string>(
    first?.t === 'seat' && cdOf(first.k) != null ? first.k : noCadreCell?.value || cadre[0]?.value || '',
  );
  // P-154: a seat cell the user puts writes what the other seat cells of its column write (so a form with a rank column
  // does not get the rank twice), else rank and name like the cells the app proposes. A cell that has a part keeps it.
  const like = columnCell(d.slots, d.props, refs[0]);
  const start = first?.t === 'seat' ? first.part : like?.part || 'who';
  // `own` is no choice of the select: a cell of own fields is held in `combo`
  const [part, setPart] = useState<SeatPart>(start === 'own' ? 'who' : start);
  // PC.2: «Συνδυασμός» = several parts in one cell (null = «Ένα στοιχείο»); the cell keeps `part` for the checks.
  // A column of own fields (stage 3c) gives a new cell the same fields.
  const [combo, setCombo] = useState<Combo | null>(
    comboOfSlot(first || (like?.part === 'own' ? like : undefined)),
  );
  const partNow = combo ? (comboPartOf(combo.parts, true) as SeatPart) : part;
  const cur = svcs.find((x) => x.value === svc);
  const refKey = refs.join();
  // the seats proposed for the cells: the ones the cells have already, else the next free seats of the service
  const auto = useMemo(() => {
    if (!cur) return [];
    const own = refs
      .map((ref) => slotAt(d.slots, ref))
      .map((slot) =>
        slot?.t === 'seat' &&
        cur.seats.some((seat) => seat.k === slot.k) &&
        columnKey(slot) === columnKey({ part: partNow, parts: combo?.parts })
          ? slot.k
          : '',
      );
    return own.every(Boolean) ? own : freeSeats(cur, d.slots, partNow, refs, combo?.parts).slice(0, refs.length);
  }, [svc, partNow, combo?.parts.join(), refKey, d.slots]);
  const [picks, setPicks] = useState<Record<string, string>>({});
  useEffect(() => setPicks({}), [svc, partNow, combo?.parts.join(), refKey]);
  const seatOf = (ref: string, i: number) => (ref in picks ? picks[ref] : auto[i] || '');
  const [text, setText] = useState(first?.t === 'text' ? first.text : textFor(model, refs[0]));
  const seatsPicked = refs.map((ref, i) => ({ ref, k: seatOf(ref, i) })).filter((x) => x.k);
  return {
    refs,
    /** What the first selected cell has already (in the map, else as a proposal). */
    first,
    kind,
    setKind,
    svc,
    setSvc,
    part,
    setPart,
    combo,
    setCombo,
    cdSvc,
    setCdSvc,
    cur,
    /** The seats of the service: the ones with no cell first, the ones with a cell last (P-075). */
    choices: cur ? seatChoices(cur.seats, d.slots, partNow, refs, combo?.parts) : [],
    seatOf,
    pickSeat: (ref: string, k: string) => setPicks({ ...picks, [ref]: k }),
    text,
    setText,
    seatsPicked,
    /** The same seat is in two of the cells. */
    dup: new Set(seatsPicked.map((x) => x.k)).size < seatsPicked.length,
    /** Selected cells that hold a formula. */
    fx: refs.filter((ref) => model.fx.includes(ref)),
    /** Selected cells that are in the map. */
    inMap: refs.filter((ref) => slotAt(d.slots, ref)),
    /** Selected cells with a proposal the user did not answer yet. */
    prop: refs.filter((ref) => !slotAt(d.slots, ref) && slotAt(d.props, ref)),
  };
}

/** What `usePanel` gives. */
export type Panel = ReturnType<typeof usePanel>;
