// The answers of the wizard «Πρώτο άνοιγμα»: the draft, the steps and what blocks «Επόμενο».
//
// Purpose: `FirstDraft` (every answer, nothing is saved until «Τέλος»), `draftOf` (start from the saved values, so the
//   row «Οδηγός πρώτου ανοίγματος» of «Ρυθμίσεις › Αρχή» starts from the current ones), `STEPS`, `stepProblem`, `withKind`.
// Does NOT: draw anything, call the store or the api, or edit the list of rooms (model/rooms.ts).
// Owner layer: renderer/features/first-start. Why: PB.1a (Michael 15/12, mockups A1-A9): the rules are testable without a render.
// Left out on purpose (PB.1a): the third box of step 1 «Λειτουργεί και ως Κέντρο» (comes with the ΕΣΣΟ wizard, PB.4);
//   the kinds «Πυροβολαρχία / ΗΚΑΠ» and «Άλλο…» (PB.2); the levels «Φυλάκιο» and «Διμοιρία / Ουλαμός» (the app has only company,
//   unit and brigade, `core/org/types.ts`); a group (Διμοιρία) per room (the platoons are still made from «ουλαμοί», as before);
//   the live papers and the designer of step 5 (PB.1b: here «Δική μου» only remembers the choice).
// Covering test: test/pb1-first-start.test.ts.
import { namesProblem, roomNamesFor } from '../../../../core/model/roomNames';
import { roomCfg } from '../../../../core/model/settingsAccess';
import type { RoomSettings } from '../../../../core/model/rooms';
import type { Settings } from '../../../../core/model/settings';
import { isUnit } from '../../../../core/model/mode';
import { unitSettingsFor, unitKindOf, type UnitKind } from '../../../../core/model/unit';
import { levelRefusal, type OrgFile, type OrgLevel } from '../../../../core/org';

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
  kind: UnitKind;
  unit: [string, string, string];
  unitName: string;
  place: string;
  commander: string;
  sergeant: string;
  /** Step 5: only the choice is remembered in PB.1a; «own» sends the user to «Επικεφαλίδες εγγράφων» after «Τέλος». */
  heads: 'today' | 'own';
  hasRooms: boolean;
  /** One own name per room ('' = «Θ4» as always). The count of rooms is the length. */
  names: string[];
  base: RoomSettings;
}

/** @returns the draft that holds the saved values (a copy: editing never touches `settings`) */
export function draftOf(settings: Settings, level: OrgLevel): FirstDraft {
  const base = roomCfg(settings);
  return {
    mode: isUnit(settings) ? 'unit' : 'centre',
    level,
    kind: unitKindOf(settings),
    unit: [...settings.unit] as [string, string, string],
    unitName: settings.unitName,
    place: settings.place,
    commander: settings.signers?.commander || '',
    sergeant: settings.signers?.sergeant || '',
    heads: 'today',
    hasRooms: base.n > 0,
    names: roomNamesFor(settings),
    base,
  };
}

/** The kind and the three lines and title that come with it («4η ΙΛΗ» → «4ος ΛΟΧΟΣ»), as the card «Μονάδα και έντυπα» shows them. */
export const withKind = (d: FirstDraft, kind: UnitKind): FirstDraft => ({ ...d, kind, ...unitSettingsFor(d, kind) });

/**
 * Why «Επόμενο» is closed on a step, or `null`.
 * @param org - the office file (null = not read: the level is not judged)
 */
export function stepProblem(step: StepId, d: FirstDraft, org: OrgFile | null): string | null {
  if (step === 'office') return org ? levelRefusal(org, d.level) || null : null;
  if (step === 'name') return d.unitName.trim() && d.place.trim() ? null : 'Γράψε το όνομα και τον τόπο της μονάδας.';
  if (step === 'rooms') {
    if (!d.hasRooms) return null;
    return d.names.length ? namesProblem(d.names) : 'Βάλε τουλάχιστον έναν θάλαμο ή διάλεξε «Όχι».';
  }
  return null;
}
