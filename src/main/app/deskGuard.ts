// The desk guard of main (L3.2): what this PC may change when the office has more than one desk.
//
// Purpose: `setDeskOrg` (the org file of this PC, kept after every save), `commandMask` (a command changed areas this desk does not
//   own: put those parts back, or refuse when it changed only those; before the commit), `patchRefusal` (the same for an undo), `ownsJob` (an automatic job runs only on
//   the desk that owns its area) and `ipcRefusal` (an IPC method that writes the state, see ipc/deskAreas.ts).
// Does NOT: read org.json (`syncJournal` passes it in), write anything, or know which command changes what (core/org/deskMap.ts).
// Owner layer: main (architecture), `app/`. Why here: `features/commands`, `ipc/handle.ts` and `features/autowrite` all need
//   it and may import only app/*.
// Cost: with no desks (every office today) `org` is null and each function returns at its first line: nothing is computed.
// Covering test: test/levels-desk-map.test.ts.
import {
  AREA_IDS,
  areasChanged,
  areasOfPatch,
  deskRefusal,
  droppedText,
  maskChange,
  hasDesks,
  idBlockOf,
  ownerName,
  ownerOf,
  ownsAll,
  ownsArea,
  desksOf,
  selfDesk,
  type DeskArea,
  type Masked,
  type OrgFile,
  type PatchAreas,
} from '../../core/org';
import { viewRefusal } from '../../core/tableview/viewShare';
import { tooBig } from '../../core/org/proposals';
import { ownFieldRefusal } from '../../core/people/ownFields';
import type { ProposeTo } from '../../shared/ipc/results';
import type { Command } from '../../shared/commands';
import type { AppState } from '../../shared/domain';

let org: OrgFile | null = null;
let checks = 0;

/** How many times the guard really judged a change (never with no desks); for the test that proves the zero cost. */
export const guardChecks = (): number => checks;

/** Keeps the org file of this PC; only an office with more than one desk is guarded. Call after every save of org.json. */
export function setDeskOrg(next: OrgFile | null): void {
  org = next && hasDesks(next) ? next : null;
}

/** The block of soldier numbers of this desk, for the command context; undefined with no desks. */
export const deskIdBlock = (): number | undefined => (org ? idBlockOf(org) : undefined);

/** The org file when the office has desks, else null. */
export const deskOrg = (): OrgFile | null => org;

/**
 * What a command may keep: null with no desks (keep all, nothing computed), else `maskChange`: the parts of areas this desk
 * does not own are put back (`dropped`, with `text` to add to the message), or a refusal when it touched only those.
 */
export function commandMask(prev: AppState, next: AppState): Masked | null {
  if (!org) return null;
  checks++;
  return maskChange(org, prev, next);
}

/** L3.9: the Greek refusal when a command changed or removed a saved view of another desk or one that came from above; '' else (also with no desks). */
export function viewGuard(prev: AppState, next: AppState): string {
  if (!org || prev.tableViews === next.tableViews) return '';
  const desk = selfDesk(org);
  const names = Object.fromEntries(desksOf(org).map((d) => [d.id, d.name]));
  return viewRefusal(prev.tableViews ?? [], next.tableViews ?? [], desk, names);
}

/**
 * L3.8: the Greek refusal when a command changed an own field (or added one) that belongs to ANOTHER desk, else null (also with
 * no desks, at the first line: nothing is computed).
 */
export function ownFieldGuard(prev: AppState, next: AppState): string | null {
  if (!org || prev.ownFields === next.ownFields) return null;
  checks++;
  const names = Object.fromEntries(desksOf(org).map((d) => [d.id, d.name]));
  return ownFieldRefusal(prev.ownFields, next.ownFields, selfDesk(org), names, true) || null;
}

/**
 * «Βάλε του …» of a clash writes an area of a desk: the Greek refusal when this desk does not own it (the mask below would
 * else only mark the clash as read), else null (also with no desks).
 */
export function clashGuard(cmd: Command, now: AppState): string | null {
  if (!org || cmd.t !== 'clashTake') return null;
  const area = now.deskClash?.find((c) => c.id === cmd.id)?.area;
  return area && area !== 'any' ? deskRefusal(org, [area]) : null;
}

const PROPOSAL_CMDS = ['propose', 'answerProposal', 'seenProposal', 'cancelProposal'];

/**
 * Who can get the command as a proposal: null with no desks (nothing computed), when the command is a proposal command, when it is
 * over `MAX_CMD_BYTES`, or when the areas it left out (`dropped`; missing = all the changed areas this desk does not own, for a
 * refused command) have more than ONE owner. Else the one owner desk.
 */
export function proposeTo(prev: AppState, next: AppState, cmd: Command, dropped?: readonly DeskArea[]): ProposeTo | null {
  if (!org) return null;
  if (PROPOSAL_CMDS.includes(cmd.t)) return null;
  const left = dropped ?? [...areasChanged(prev, next)].filter((a) => !ownsArea(org as OrgFile, a));
  const owners = new Set(left.map((a) => ownerOf(org as OrgFile, a)));
  if (owners.size !== 1 || tooBig(cmd)) return null;
  return { id: [...owners][0], name: ownerName(org, left[0]) };
}

/** «Δεν άλλαξαν: …» for the areas a command left out, or '' (also with no desks). */
export const droppedNote = (dropped: readonly DeskArea[]): string =>
  org && dropped.length ? droppedText(org, dropped) : '';

/** null when this desk owns every area an undo patch touches (or no desks), else the Greek refusal. */
export function patchRefusal(patch: PatchAreas, settingsNow: AppState['settings']): string | null {
  if (!org) return null;
  checks++;
  return deskRefusal(org, areasOfPatch(patch, settingsNow));
}

/** True when an automatic job of `area` may run here: no desks, or this desk owns the area. */
export const ownsJob = (area: DeskArea): boolean => !org || ownsArea(org, area);

/** null when the IPC method may run here: no desks, or this desk owns the areas (`'all'` = every area). */
export function ipcRefusal(areas: readonly DeskArea[] | 'all'): string | null {
  if (!org) return null;
  const list = areas === 'all' ? AREA_IDS : areas;
  return ownsAll(org, list) ? null : deskRefusal(org, list);
}
