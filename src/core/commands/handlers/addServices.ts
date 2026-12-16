// Handler of `addServices`: the whole wizard «Οδηγός υπηρεσιών» in one command = one undo.
//
// Purpose: `handleAddServices` runs the handlers the settings already use, one after the other on the same state: `addPhase`
//   when the set is new (an empty set keeps only the permanent Λ/Υ-Δ/Υ and copies no services map), then `addBlock` for each
//   service, in the order of the wizard.
// Does NOT: put the set in force (`setPhase` changes every day, the past ones too; the user picks the set in the Θέσεις) or
//   write any Excel/Word file. It adds no field to the stored data: only what `addPhase` and `addBlock` write.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: PB.3a (Michael 15/12, mockups A16-A21): «Τίποτα δεν αποθηκεύεται πριν το τέλος του οδηγού», and one «Αναίρεση».
// Covering test: test/pb3-svc-wizard.test.ts.
import { phaseList, phaseName } from '../../model/settingsAccess';
import type { Phase } from '../../model/duty';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';
import { handleAddBlock, handleAddPhase } from './phases';

/** The id of the set `addPhase` made last (the new set is always appended). */
const lastPhaseId = (s: AppState): Phase => (s.settings.phases || []).at(-1)!.id;

/** The new set as `addPhase` makes it, or, when `empty`, with no service but the Λ/Υ-Δ/Υ and with no copied map. */
function withNewSet(s: AppState, set: Extract<CommandOf<'addServices'>['set'], { kind: 'new' }>, ctx: Ctx): AppState {
  const made = handleAddPhase(s, { t: 'addPhase', name: set.name, from: set.from }, ctx).state;
  if (!set.empty) return made;
  const id = lastPhaseId(made);
  const { cellMaps: _copied, ...rest } = made.settings;
  const settings = {
    ...rest,
    ...(s.settings.cellMaps ? { cellMaps: s.settings.cellMaps } : {}),
    phases: (made.settings.phases || []).map((x) =>
      x.id === id ? { ...x, blocks: x.blocks.filter((b) => b.kind === 'ly') } : x,
    ),
  };
  return { ...made, settings };
}

/** Handler of the command `addServices`. */
export function handleAddServices(s: AppState, c: CommandOf<'addServices'>, ctx: Ctx): Result {
  if (c.set.kind === 'current' && !phaseList(s.settings, true).some((x) => x.id === (c.set as { phase: Phase }).phase))
    throw new Error('Δεν βρέθηκε το σετ υπηρεσιών');
  let state = c.set.kind === 'new' ? withNewSet(s, c.set, ctx) : s;
  const phase = c.set.kind === 'new' ? lastPhaseId(state) : c.set.phase;
  state = c.services.reduce((st, svc) => handleAddBlock(st, { ...svc, t: 'addBlock', phase }, ctx).state, state);
  const names = c.services.map((x) => x.name.trim()).join(', ');
  const where =
    c.set.kind === 'new'
      ? 'Νέο σετ υπηρεσιών: ΦΡΟΥΡΑ ' + phaseName(state.settings, phase)
      : 'ΦΡΟΥΡΑ ' + phaseName(state.settings, phase);
  return {
    state,
    text: 'Οδηγός υπηρεσιών · ' + where + (names ? ': ' + names : '') + ' (' + c.services.length + ' υπηρεσίες)',
    files: [],
  };
}
