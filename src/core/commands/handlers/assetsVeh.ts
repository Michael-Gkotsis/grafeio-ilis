// Handlers: the vehicles (fuel, kilometres, driver).
//
// Purpose: the handlers of `assetFuel`, `assetKm` and `assetDriver`.
// Does NOT: the other register commands (assets.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/assets and core/model.
// Why: ported from main (#348, phase 5). km/kmOn change only when the day is not older than the last reading
//   (`withKm`), so a late entry never moves the counter back.
// Covering test: test/vehicles.test.ts.
import { assetCfgOf, catOf } from '../../assets/assets';
import { driverText, kmTxt, numTxt, vehName, withKm } from '../../assets/vehicles';
import type { Asset } from '../../model/assets';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';
import { assetEvent, assetTarget, putAsset } from './assetsKit';

/** Handler of `assetFuel`: a fill-up (litres, and the km of the odometer). */
export function handleAssetFuel(s: AppState, c: CommandOf<'assetFuel'>, ctx: Ctx): Result {
  const { cur, a0 } = assetTarget(s, c, ctx);
  if (!(c.litres > 0)) throw new Error('Γράψε πόσα λίτρα');
  const km = c.km != null && isFinite(c.km) && c.km >= 0 ? c.km : undefined;
  const cat = catOf(assetCfgOf(s.settings), a0.cat);
  const text = numTxt(c.litres) + ' λίτρα' + (km != null ? ' στα ' + kmTxt(km, cat) : '');
  const ev = assetEvent(ctx, a0.id, c.date, 'fuel', text, { litres: c.litres, ...(km != null ? { km } : {}) });
  return { state: putAsset(s, cur, withKm(a0, km, c.date), ev), text: 'Οχήματα: γέμισμα ' + vehName(a0), files: [] };
}

/** Handler of `assetKm`: a reading of the kilometres (or engine hours). */
export function handleAssetKm(s: AppState, c: CommandOf<'assetKm'>, ctx: Ctx): Result {
  const { cur, a0 } = assetTarget(s, c, ctx);
  if (!isFinite(c.km) || c.km < 0) throw new Error('Γράψε τα χιλιόμετρα');
  const cat = catOf(assetCfgOf(s.settings), a0.cat);
  const ev = assetEvent(ctx, a0.id, c.date, 'km', kmTxt(c.km, cat), { km: c.km });
  return {
    state: putAsset(s, cur, withKm(a0, c.km, c.date), ev),
    text: 'Οχήματα: χιλιόμετρα ' + vehName(a0),
    files: [],
  };
}

/** Handler of `assetDriver`: the driver of the vehicle (null: none). */
export function handleAssetDriver(s: AppState, c: CommandOf<'assetDriver'>, ctx: Ctx): Result {
  const { cur, a0 } = assetTarget(s, c, ctx);
  const a: Asset = { ...a0 };
  if (c.driver) a.driver = c.driver;
  else delete a.driver;
  const text = c.driver ? 'οδηγός: ' + driverText(s, c.driver) : 'χωρίς οδηγό';
  return {
    state: putAsset(s, cur, a, assetEvent(ctx, a.id, c.date, 'assign', text)),
    text: 'Οχήματα: οδηγός ' + vehName(a0),
    files: [],
  };
}
