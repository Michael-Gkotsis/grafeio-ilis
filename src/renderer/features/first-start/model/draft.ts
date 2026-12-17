// The answers of the wizard «Πρώτο άνοιγμα»: the draft, the steps and what blocks «Επόμενο».
//
// Purpose: `FirstDraft` (every answer, nothing is saved until «Τέλος»), `draftOf` (start from the saved values, so the
//   row «Οδηγός πρώτου ανοίγματος» of «Ρυθμίσεις › Αρχή» starts from the current ones), `STEPS`, `stepProblem`, `withKind`.
// Does NOT: draw anything, call the store or the api, or edit the list of rooms (model/rooms.ts).
// Owner layer: renderer/features/first-start. Why: PB.1a (Michael 15/12, mockups A1-A9): the rules are testable without a render.
// Left out on purpose (PB.1a): the third box of step 1 «Λειτουργεί και ως Κέντρο» (comes with the ΕΣΣΟ wizard, PB.4);
//   the kinds «Πυροβολαρχία / ΗΚΑΠ» and «Άλλο…» (PB.2); the levels «Φυλάκιο» and «Διμοιρία / Ουλαμός» (the app has only company,
//   unit and brigade, `core/org/types.ts`); a group (Διμοιρία) per room (the platoons are still made from «ουλαμοί», as before);
//   (the designer and the live papers of step 5 came with PB.1b: model/headDraft.ts, model/headStart.ts).
// Covering test: test/pb1-first-start.test.ts.
import { namesProblem, roomNamesFor } from '../../../../core/model/roomNames';
import { roomCfg } from '../../../../core/model/settingsAccess';
import type { RoomSettings } from '../../../../core/model/rooms';
import type { Settings } from '../../../../core/model/settings';
import { isUnit } from '../../../../core/model/mode';
import { unitSettingsFor, unitKindOf, type UnitKind } from '../../../../core/model/unit';
import { tierOf, tierRefusal, type OrgFile, type OrgLevel } from '../../../../core/org';
import type { HeadZones } from '../../../../core/forms/docHead';
import type { SigForm } from '../../../../core/model/documents';
import { HEAD_PAPERS, headBase } from './headStart';

/** The seven steps, in order. */
export const STEPS = [
  { id: 'mode', label: 'Λειτουργία' },
  { id: 'office', label: 'Γραφείο' },
  { id: 'kind', label: 'Μονάδα' },
  { id: 'name', label: 'Όνομα' },
  { id: 'heads', label: 'Επικεφαλίδες' },
  { id: 'rooms', label: 'Θάλαμοι' },
  { id: 'check', label: 'Έλεγχος' },
] as const;

/** The id of a step. */
export type StepId = (typeof STEPS)[number]['id'];

/** The last step has «Τέλος», not «Επόμενο». */
export const LAST_STEP = STEPS.length - 1;

/** Every answer of the wizard. `base` = the saved room settings: kept platoons stay when the room count does not change. */
export interface FirstDraft {
  mode: 'centre' | 'unit';
  level: OrgLevel;
  /** L5.2: the tier (10…60); it counts only when it is stored as `level` (`tierOf`), else the default tier of the level. */
  tier?: number;
  kind: UnitKind;
  unit: [string, string, string];
  unitName: string;
  place: string;
  commander: string;
  sergeant: string;
  /** Step 5: «own» = the user's own header (`headZ`, `headForms`); it is saved only when it differs from «Όπως σήμερα». */
  heads: 'today' | 'own';
  /** The three boxes of the own header; they start as «Όπως σήμερα» and follow the 3 unit lines until the user edits them. */
  headZ: HeadZones;
  /** The papers that take the own header (ticks of «Πού μπαίνει»). */
  headForms: SigForm[];
  hasRooms: boolean;
  /** One own name per room ('' = «Θ4» as always). The count of rooms is the length. */
  names: string[];
  base: RoomSettings;
}

/** @returns the draft that holds the saved values (a copy: editing never touches `settings`) */
export function draftOf(settings: Settings, level: OrgLevel, tier?: number): FirstDraft {
  const base = roomCfg(settings);
  return {
    mode: isUnit(settings) ? 'unit' : 'centre',
    level,
    ...(tier !== undefined && { tier }),
    kind: unitKindOf(settings),
    unit: [...settings.unit] as [string, string, string],
    unitName: settings.unitName,
    place: settings.place,
    commander: settings.signers?.commander || '',
    sergeant: settings.signers?.sergeant || '',
    heads: 'today',
    headZ: headBase(settings),
    headForms: [...HEAD_PAPERS],
    hasRooms: base.n > 0,
    names: roomNamesFor(settings),
    base,
  };
}

/** The kind and the three lines and title that come with it («4η ΙΛΗ» → «4ος ΛΟΧΟΣ»), as the card «Μονάδα και έντυπα» shows them. */
export const withKind = (d: FirstDraft, kind: UnitKind): FirstDraft => ({ ...d, kind, ...unitSettingsFor(d, kind, d.kind) });

/**
 * Why «Επόμενο» is closed on a step, or `null`.
 * @param org - the office file (null = not read: the level is not judged)
 */
export function stepProblem(step: StepId, d: FirstDraft, org: OrgFile | null): string | null {
  // the tier the office has already is no change, so it is never refused
  if (step === 'office') return org && tierOf(d) !== tierOf(org.self) ? tierRefusal(org, tierOf(d)) : null;
  if (step === 'name') return d.unitName.trim() && d.place.trim() ? null : 'Γράψε το όνομα και τον τόπο της μονάδας.';
  if (step === 'rooms') {
    if (!d.hasRooms) return null;
    return d.names.length ? namesProblem(d.names) : 'Βάλε τουλάχιστον έναν θάλαμο ή διάλεξε «Όχι».';
  }
  return null;
}
