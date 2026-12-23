// What «Τέλος» writes: the command and the level change.
//
// Purpose: `setupCommand` (the ONE command `firstSetup`, one undo; with the own header of step 5 when it was made) and `levelChange` (the level to send to the office file,
//   or `null` when it did not change).
// Does NOT: run anything (model/useFirstStart.ts does) or draw.
// Owner layer: renderer/features/first-start. Why: PB.1a; the save is a plan that a test can read.
// Covering test: test/pb1-first-start.test.ts.
import type { Command } from '../../../../core/commands/types';
import { tierOf, type OrgFile, type OrgLevel, type Tier } from '../../../../core/org';
import type { ISODate } from '../../../../core/lib/dates';
import { headCmd } from './headDraft';
import { roomsOf } from './rooms';
import { setupHide, setupOf } from '../../../shared/lib/functions';
import { stepsOf, type FirstDraft } from './draft';

/** The text of a header line is saved as typed, without blanks around it. */
const line = (x: string): string => x.trim();

/** @param today - the day written to `settings.setupDone` */
export function setupCommand(d: FirstDraft, today: ISODate): Extract<Command, { t: 'firstSetup' }> {
  const head = headCmd(d);
  return {
    t: 'firstSetup',
    mode: d.mode,
    kind: d.kind,
    unit: [line(d.unit[0]), line(d.unit[1]), line(d.unit[2])],
    unitName: line(d.unitName),
    place: line(d.place),
    commander: line(d.commander),
    sergeant: line(d.sergeant),
    // a skipped step writes nothing about rooms
    ...(stepsOf(d).some((s) => s.id === 'rooms') && { rooms: roomsOf(d) }),
    ...(d.job && d.job !== setupOf({ hide: d.savedHide }) && { hide: setupHide(d.job) }),
    done: today,
    ...(head ? { head } : {}),
  };
}

/** The level to write with `orgSet`, or `null` when the office keeps its level (or the file is not read). */
export const levelChange = (d: FirstDraft, org: OrgFile | null): OrgLevel | null =>
  org && org.self.level !== d.level ? d.level : null;

/** The tier to write with `orgSet`, or `null` when the office keeps its tier (or the file is not read). */
export const tierChange = (d: FirstDraft, org: OrgFile | null): Tier | null =>
  org && tierOf(org.self) !== tierOf(d) ? tierOf(d) : null;
