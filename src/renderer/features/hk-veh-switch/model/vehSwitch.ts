// When the line «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» shows, and the words of the register option.
// Purpose: `vehSwitchShown` (vehicles in the register AND the section «Κατάσταση οχημάτων» of the ΗΚΑΙ is off) and
//   `regNote` (the typed «Είδος» is not used with «Από το μητρώο οχημάτων»).
// Does NOT: draw anything or save anything (ui/HkVehSwitch.tsx does).
// Owner layer: renderer/features/hk-veh-switch (pure).
// Why: P-051 / P-065: vehicles were saved right, the ΗΚΑΙ did not show them and nothing on Οχήματα or on the ΗΚΑΙ screen
//   said the switch is off.
// Covering test: test/pr223-hkai-screens.test.ts.
import { vehicleRows } from '../../../../core/assets/vehicles';
import { hkOn } from '../../../../shared/domain';
import type { AppState } from '../../../../shared/domain';
import { fnShown } from '../../../shared/lib/functions';

/** True when «ΗΚΑΙ» is open, the register has vehicles and the ΗΚΑΙ section «Κατάσταση οχημάτων» is closed. */
export const vehSwitchShown = (
  s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'assetLog' | 'settings'>,
): boolean => fnShown(s.settings, 'hkai') && !hkOn(s.settings, 'veh') && vehicleRows(s).length > 0;

/** The short text under «Από το μητρώο οχημάτων»: the kind comes from the category of each vehicle. */
export const REG_NOTE = 'Το «Είδος» που γράφεις δεν χρησιμοποιείται: κάθε γραμμή παίρνει το είδος της κατηγορίας.';
