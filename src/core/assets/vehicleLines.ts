// «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ» of the ΗΚΑΙ / ΗΚΑΛ back page: one line for each vehicle kind of the register.
//
// Purpose: `hkaiVehLines` gives the lines the back page writes: with «Από το μητρώο οχημάτων» ON one line for each kind
//   (category) of the vehicles, each with its own numbers (`vehHkai` with `only`); OFF, or with no vehicle in the register,
//   the one line typed by hand (`hkaiVeh`, as before).
// Does NOT: write Excel (main/shared/forms/hkaiBackVeh.ts) or change the counts of `vehHkai`.
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: @decision Michael 11/12 (PR 2.23, P-064): all kinds were joined in one row («ΤΡΟΧΟΦΟΡΑ, ΕΡΠΥΣΤΡΙΟΦΟΡΑ») and the paper
//   cut it. The typed «Είδος» is not used with the register: the kind comes from the category. With ONE kind the typed
//   numbers still win (as in `hkaiVeh`); with several kinds a typed number cannot belong to one line, so it is not used.
// Covering test: test/pr223-hkai-form.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { HkVehicle } from '../model/hkaiSettings';
import type { AppState } from '../model/state';
import { assetCfgOf, type AssetRow } from './assets';
import { hkaiVeh, vehHkai, vehicleRows } from './vehicles';

type VehState = Pick<AppState, 'people' | 'cadreList' | 'assets' | 'assetLog' | 'settings'>;

/** The kind of a vehicle row: its category, else (a category that was deleted) its own type. */
const kindOf = (r: AssetRow): string => (r.cat ? 'c:' + r.a.cat : 't:' + upper(r.a.type || ''));

/** The kinds of the vehicles in the register, in the order of the categories, then the others as they come. */
export function vehicleKinds(s: VehState): string[] {
  const rows = vehicleRows(s);
  const order = assetCfgOf(s.settings).cats.map((c) => 'c:' + c.id);
  const kinds = [...new Set(rows.map(kindOf))];
  return [
    ...kinds.filter((k) => order.includes(k)).sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    ...kinds.filter((k) => !order.includes(k)),
  ];
}

/**
 * The lines of the vehicle table of day `d` (one for each kind with the register on). Empty = nothing to write.
 * @see test/pr223-hkai-form.test.ts
 */
export function hkaiVehLines(s: VehState, d: ISODate): HkVehicle[] {
  const typed = s.settings.hkai?.veh;
  const one = (): HkVehicle[] => {
    const v = hkaiVeh(s, d);
    return v ? [v] : [];
  };
  if (!s.settings.hkai?.vehReg || !vehicleRows(s).length) return one();
  const lines = vehicleKinds(s)
    .map((k) => vehHkai(s, d, (r) => kindOf(r) === k))
    .filter((v): v is HkVehicle => !!v);
  if (lines.length !== 1) return lines;
  const [c] = lines;
  return [
    {
      type: c.type,
      prov: typed?.prov ?? c.prov,
      kin: typed?.kin ?? c.kin,
      maint: typed?.maint ?? c.maint,
      dmg: typed?.dmg ?? c.dmg,
    },
  ];
}
