// The state of the seat words of a «Κείμενο» cell on the screen «Χάρτης…» (PC.2, mockup C5).
//
// Purpose: `useHours` keeps the seat of the words (default: the seat of a seat cell in the same row), the form of the
//   hours (the form that looks like the old text of the cell first), the own form and the choice «only the shifts of the
//   day»; `hoursFields` makes the optional fields of the text cell from them.
// Does NOT: change the draft or draw anything (ui/HoursField.tsx).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the text cell stores only the seat (`k`) and the form (`hf`, `hs`, `hn`): the hours are made again at every export.
// Covering test: test/pc2-screen.test.ts.
import { useState } from 'react';
import { DEFAULT_HOURS, detectHoursForm, OWN_HOURS, OWN_SEP, isOwnHours } from '../../../../core/excel-in/cellMapHours';
import { hasSeatWord } from '../../../../core/excel-in/cellMapSeatWords';
import { cdOf } from '../../../../core/excel-in/cellMapSources';
import { refRC } from '../../../../core/excel-in/cellMapShift';
import type { HoursFields, MapSlot } from '../../../../core/excel-in/cellMap';

/** What the panel keeps for the seat words of a text. */
export interface Hours {
  k: string;
  hf: string;
  hs: string;
  hn: boolean;
}

/** The seat of a seat cell of a soldier in the same row as `ref`, or ''. */
export const rowSeat = (slots: MapSlot[], ref: string): string => {
  const row = refRC(ref).r;
  const cell = slots.find(
    (slot) => slot.t === 'seat' && !slot.sheet && cdOf(slot.k) == null && refRC(slot.ref).r === row,
  );
  return cell && cell.t === 'seat' ? cell.k : '';
};

/** The first state of the panel: what the cell has, else the seat of its row and the form of its old text. */
export function startHours(first: MapSlot | undefined, slots: MapSlot[], ref: string, oldText: string): Hours {
  const own = first?.t === 'text' ? first : undefined;
  return {
    k: own?.k ?? rowSeat(slots, ref),
    hf: own?.hf ?? detectHoursForm(oldText) ?? DEFAULT_HOURS,
    hs: own?.hs ?? OWN_SEP,
    hn: own?.hn === true,
  };
}

/** The optional fields of the text cell: nothing for a text with no seat word or no seat. */
export function hoursFields(text: string, h: Hours): HoursFields {
  if (!h.k || !hasSeatWord(text)) return {};
  return {
    k: h.k,
    ...(text.includes('{hours}')
      ? { hf: h.hf, ...(isOwnHours(h.hf) ? { hs: h.hs } : {}), ...(h.hn ? { hn: true as const } : {}) }
      : {}),
  };
}

/** The state hook. */
export function useHours(first: MapSlot | undefined, slots: MapSlot[], ref: string, oldText: string) {
  const [hours, setHours] = useState<Hours>(() => startHours(first, slots, ref, oldText));
  return {
    hours,
    set: (patch: Partial<Hours>) => setHours({ ...hours, ...patch }),
    /** The own form with its default when the user turns it on. */
    ownOn: () => setHours({ ...hours, hf: isOwnHours(hours.hf) ? hours.hf : OWN_HOURS }),
  };
}
