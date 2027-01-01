// What a JOINED state (the read-only state of several offices) knows about its offices.
//
// Purpose: the types `JoinedPart` and `JoinedInfo` of `AppState.joined`.
// Does NOT: make them (core/org/merge.ts). Never stored: a state that is saved has no `joined`.
// Owner layer: core/model (types only).
// Why: offices use the same list keys for different things and have their own ΗΚΑΙ time, so the ΗΚΑΙ of the joined state
//   counts every office by its own rules (core/duty/hkaiJoined.ts) and the totals are exactly the sum of the offices.
// Covering test: test/levels-joined-state.test.ts.
import type { OwnField } from './ownField';
import type { ISODate } from '../lib/dates';
import type { BackFix, DayPlan, Guards, Rules } from './dutyRules';
import type { Gear } from './gear';
import type { RoomPlan } from './roomPlan';
import type { UserLists } from './lists';
import type { HkaiManual } from './hkaiSettings';
import type { SeatlessDuty } from './records';
import type { Settings } from './settings';

/**
 * What one office's presence is read by, in its own words (its duty posts, lists, exit hours and columns): only the
 * soldier numbers and ids are the joined ones. «Δύναμη» of a joined state counts each office from this, so it counts
 * exactly as the office does at home.
 */
export interface JoinedHome {
  settings: Settings;
  rules: Rules;
  /**
   * Status id → the office's own key of the column typed on it. The statuses themselves are the joined ones
   * (`homeStates` picks them): a second copy of every status would double what is sent to the window.
   */
  hkCols: Record<string, string>;
  guards: Guards;
  dutyLog: Record<ISODate, SeatlessDuty[]>;
  dayPlan?: Record<ISODate, DayPlan>;
  nightTraining: Record<ISODate, true>;
  backFix?: BackFix[];
  outNotes?: Record<ISODate, Record<number, string>>;
  outStay?: Record<ISODate, number[]>;
  ownFields?: OwnField[];
  /** The office's κατόψεις with the joined soldier numbers and cadre ids; missing when it has none. */
  roomPlans?: RoomPlan[];
}

/** One office of a joined state. */
export interface JoinedPart {
  id: string;
  name: string;
  /** The office of this PC: its soldier numbers and ids are unchanged. */
  own?: true;
  /** Soldier numbers of the office are `(slot + 1) * 1_000_000 + id`; the own office has -1. */
  slot: number;
  /** The office's own lists, with its ΗΚΑΙ columns and rows named as in the joined lists. */
  lists?: UserLists;
  /** `rules.hkTime` of the office. */
  hkTime: string;
  /** ΗΚΑΙ row → the typed cadre numbers of the office when it has no cadre list, else empty. */
  cadreFixed: Record<string, number>;
  /** The hand-written ΗΚΑΙ cells of the office, with the joined rows and columns. */
  manual: Record<ISODate, HkaiManual>;
  home: JoinedHome;
  /** Weapons and vehicles as counts (core/assets/gear.ts); missing when the join was made with no day. */
  gear?: Gear;
}

export interface JoinedInfo {
  parts: JoinedPart[];
  /** ΗΚΑΙ row → the typed cadre numbers of the offices that have no cadre list. */
  cadreFixed: Record<string, number>;
  /** An office has a duty outside the camp. */
  svcAway: boolean;
  /** Day → the filled seats of all the offices. */
  seats: Record<ISODate, number>;
}
