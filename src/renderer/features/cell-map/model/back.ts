// The back page of the ΗΚΑΙ on the screen «Χάρτης…» (step 5c of the template map): the pure part.
//
// Purpose: `backValues` = what a back page cell shows on the picture; `freshBack` = the proposals that still make
//   sense; `putPlan`, `sideAfterPut`, `propsAfterPut`, `withBackPut` = what changes when cells of the sheet on the
//   screen get an answer (the cells of other sheets, the open proposals, the draft); `BackNoteProps` and `HkBack` = what
//   the summary and the body get.
// Does NOT: hold React state (useHkBack.ts does), give the value a back page cell gets at the export (main does:
//   main/shared/forms/cellBack.ts), or decide what an item is (core/excel-in/cellMapBack.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#603, src/renderer/screens/cellMapBack.ts and the back page part of `HkMapDialog`). The cells
//   of the sheet of the front page live in the draft (`HkDraft.own`); the cells of other sheets live next to it with the
//   name of their sheet; both go into the same map.
// Covering test: test/cell-map-back.test.ts.
import { upper } from '../../../../core/lib/text';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { dropSlots } from '../../../../core/excel-in/cellMapEdit';
import {
  BACK_SHORT,
  BACK_SKIP,
  backKey,
  backOld,
  backRank,
  isBackSec,
  isBackSlot,
  type BackItem,
} from '../../../../core/excel-in/cellMapBack';
import { hkOn } from '../../../../core/model/settingsAccess';
import type { Settings } from '../../../../core/model/settings';
import type { HkDraft } from '../../../../core/excel-in/cellMapHkDraft';

/**
 * What every back page cell of the sheet on the screen shows on the picture: the short name of its item in capitals,
 * and for a section with several cells also which row of the section it is («ΑΔΕΙΕΣ 2»).
 * @param slots the cells as the sheet on the screen sees them (its own cells have no sheet name)
 */
export function backValues(slots: MapSlot[]): Record<string, string> {
  const back = slots.filter(isBackSlot);
  const rank = backRank(slots);
  const many = (item: BackItem) => isBackSec(item) && back.filter((slot) => slot.item === item).length > 1;
  return Object.fromEntries(
    back
      .filter((slot) => !slot.sheet)
      .map((slot) => [slot.ref, upper(BACK_SHORT[slot.item]) + (many(slot.item) ? ' ' + (rank(slot) + 1) : '')]),
  );
}

/**
 * The back page proposals that make sense: not on a cell the map has, not for an item that has a cell, and not for an
 * item the user said is not on this form. An item with a proposal on two sheets shows on both; when the user accepts
 * one, the other goes (`propsAfterPut`).
 * @param slots the cells of the map as the sheet of the proposals sees them
 */
export function freshBack(props: MapSlot[], slots: MapSlot[], skip: string[]): MapSlot[] {
  const taken = new Set(slots.filter((slot) => !slot.sheet).map((slot) => slot.ref));
  const items = new Set(slots.filter(isBackSlot).map((slot) => backKey(slot.item)));
  return props.filter(
    (slot) =>
      slot.t === 'back' &&
      !taken.has(slot.ref) &&
      !items.has(backKey(slot.item)) &&
      !skip.includes(BACK_SKIP + backKey(slot.item)),
  );
}

/** What an answer for cells of the sheet on the screen changes. */
export interface PutPlan {
  /** The new cells as the map stores them (with the name of the other sheet, when one is on the screen). */
  stored: MapSlot[];
  /** The earlier cells of the single items among them, on any sheet: a single item has one cell, so they leave. */
  old: MapSlot[];
  /** The items the new cells answer (`lyN` counts as `ly`). */
  keys: Set<BackItem>;
}

/**
 * The plan of an answer.
 * @param all every cell of the map, on every sheet
 * @param add the new cells, with no sheet name
 * @param view the other sheet on the screen; empty = the sheet of the front page
 */
export function putPlan(all: MapSlot[], add: MapSlot[], view: string): PutPlan {
  const stored = view ? add.map((slot): MapSlot => ({ ...slot, sheet: view })) : add;
  return {
    stored,
    old: backOld(all, stored),
    keys: new Set(add.filter(isBackSlot).map((slot) => backKey(slot.item))),
  };
}

/** The cells of the other sheets after an answer: the old cells of the plan leave, the new ones replace what was there. */
export const sideAfterPut = (side: MapSlot[], plan: PutPlan, view: string): MapSlot[] => [
  ...side.filter(
    (slot) =>
      !plan.old.some((old) => old.sheet === slot.sheet && old.ref === slot.ref) &&
      !(view && slot.sheet === view && plan.stored.some((put) => put.ref === slot.ref)),
  ),
  ...(view ? plan.stored : []),
];

/** The open proposals after an answer: the ones for the answered items go (on every sheet), and the ones on the cells. */
export const propsAfterPut = (props: MapSlot[], plan: PutPlan, view: string): MapSlot[] =>
  props.filter(
    (slot) =>
      !(slot.t === 'back' && plan.keys.has(backKey(slot.item))) &&
      !((slot.sheet || '') === view && plan.stored.some((put) => put.ref === slot.ref)),
  );

const answers = (key: string, keys: Set<BackItem>): boolean =>
  key.startsWith(BACK_SKIP) && [...keys].some((item) => BACK_SKIP + item === key);

/**
 * The draft after an answer: the old cells of the plan on the sheet of the front page leave, and an answered item is
 * not «not on this form» any more.
 */
export const withBackPut = (d: HkDraft, plan: PutPlan): HkDraft => ({
  ...d,
  own: dropSlots(
    d.own,
    plan.old.filter((slot) => !slot.sheet).map((slot) => slot.ref),
  ),
  skip: d.skip.filter((key) => !answers(key, plan.keys)),
});

/** Props of `BackNote` («Πίσω σελίδα» in the summary). */
export interface BackNoteProps {
  /** Every cell of the map, on every sheet. */
  all: MapSlot[];
  /** The proposals of the sheet on the screen, with no sheet name. */
  props: MapSlot[];
  /**
   * Items that do not count as «no cell»: the ones with a proposal on any sheet, and the ones the unit switched off in
   * the ΗΚΑΙ settings.
   */
  waiting: BackItem[];
  skip: string[];
  /** The file has more sheets. */
  others: boolean;
  /** The leaves section has a cell and the section default is off: the leaves are written only on days with the switch on. */
  leavesOff?: boolean;
  /** «Γράφε τις πάντα»: turns the section default on. */
  onLeavesAlways?: () => void;
  onAccept: () => void;
  /** «Δεν τα έχει αυτό το έντυπο»: the `back:<item>` keys. */
  onSkip: (keys: string[]) => void;
}

/** The back page as the body of the ΗΚΑΙ screen gets it. */
export interface HkBack {
  /** Every cell of the map, on every sheet. */
  all: MapSlot[];
  /** The back page proposals of the sheet of the front page (none while another sheet is on the screen). */
  props: MapSlot[];
  /** Puts cells of the sheet on the screen into the map (`add` has no sheet name). */
  put: (add: MapSlot[]) => void;
  note: BackNoteProps;
}

/** The leaves section has a cell in the map and the section default is off: «Οι άδειες γράφονται μόνο όταν…». */
export const leavesOff = (settings: Settings, all: MapSlot[]): boolean =>
  !hkOn(settings, 'lv') && all.some((slot) => isBackSlot(slot) && slot.item === 'leaves');
