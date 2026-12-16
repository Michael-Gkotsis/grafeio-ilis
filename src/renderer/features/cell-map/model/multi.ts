// The tick list of states of a name list on the screen «Χάρτης…» (PC.3): the pure part.
//
// Purpose: which sources the tick list shows at once and which in the folded «Και:» line (`splitChoices`), where a state
//   already has its own list («ήδη στο B23», `alreadyAt`) and the code of a state for the tag (`stateCode`).
// Does NOT: hold React state, or decide who is in a list (core/excel-in/cellMapLists.ts `listRows`).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the order, the ticks and the stored fields are pure in core/excel-in/cellMapMulti.ts; this file only sorts the
//   sources of `listGroups` for the picture of mockup C6.
// Covering test: test/pc3-states.test.ts, test/pc3-screen.test.ts.
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { listKey } from '../../../../core/excel-in/cellMapLists';
import { codeOfStatus } from '../../../../core/statuses/dayCode';
import { STATE_TARGETS } from '../../../../core/excel-in/listSvc';
import type { ListGroups } from './lists';
import type { Status } from '../../../../core/model/status';

/** The states a unit's form most often groups: they are always in the tick list. */
const MAIN_STATES = ['st:NOS', 'st:EY', 'st:EA', 'st:EO', 'st:STEP', 'st:PUN'];

/** One source of the tick list. */
export interface StateChoice {
  value: string;
  label: string;
}

/**
 * The sources in two parts: `main` = the common states, `more` = every other state, the Εξοδούχοι lists and the rooms (the
 * folded «Και:» line).
 */
export function splitChoices(groups: ListGroups): { main: StateChoice[]; more: StateChoice[] } {
  const all = groups.flatMap((group) => group.items);
  return {
    main: MAIN_STATES.flatMap((value) => all.filter((item) => item.value === value)),
    more: all.filter((item) => !MAIN_STATES.includes(item.value)),
  };
}

/** The reference of the first cell of a list that has only `state` (a list of one source), or null: «ήδη στο B23». */
export function alreadyAt(slots: MapSlot[], state: string): string | null {
  const own = slots.filter((slot) => slot.t === 'list' && listKey(slot) === state);
  const first = own.reduce<MapSlot | null>(
    (top, slot) => (!top || (slot.t === 'list' && top.t === 'list' && slot.i < top.i) ? slot : top),
    null,
  );
  return first ? first.ref : null;
}

/** The code a state writes after the name (the code the app gives its status: «ΝΟΣ», «Ε.Υ»); the label of a source with no status. */
export function stateCode(state: string): string {
  const target = STATE_TARGETS.find((one) => one.value === state);
  const type = target && target.types !== 'abs' ? target.types[0] : null;
  return type ? codeOfStatus({ type, kind: '', note: '', from: '2000-01-01' } as unknown as Status) : '';
}
