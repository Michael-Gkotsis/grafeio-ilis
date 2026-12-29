// What a JOINED state (the read-only state of several offices) knows about its offices.
//
// Purpose: the types `JoinedPart` and `JoinedInfo` of `AppState.joined`.
// Does NOT: make them (core/org/merge.ts). Never stored: a state that is saved has no `joined`.
// Owner layer: core/model (types only).
// Why: offices use the same list keys for different things and have their own ΗΚΑΙ time, so the ΗΚΑΙ of the joined state
//   counts every office by its own rules (core/duty/hkaiJoined.ts) and the totals are exactly the sum of the offices.
// Covering test: test/levels-joined-state.test.ts.
import type { ISODate } from '../lib/dates';
import type { UserLists } from './lists';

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
