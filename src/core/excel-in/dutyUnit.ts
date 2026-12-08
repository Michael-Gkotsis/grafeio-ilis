// The duty check of ANOTHER unit: the profile (settings.tplProfiles, kind 'duties') says what each code of its file means.
//
// Purpose: the «translator» for reading and writing: from the profile two tables are made and put in a COPY of the
//   settings only for the calculation (`Settings.unitCodes` / `unitOut`, never stored). So the same code (`planDuties`,
//   `planDutiesWrite`) that reads and writes our own file reads and writes theirs, and our own file does not change at
//   all: without `b.unit` the same objects are returned.
// Does NOT: read or write any file, or guess a meaning (core/excel-in/dutyGrid.ts guesses, the user confirms).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/model only.
// Why: ported from main (src/shared/dutyUnit.ts, #370); no import of the lexicon here (planDuties loads this file).
// Covering test: test/duty-unit-grid.test.ts.
import { codeKey } from '../model/codes';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { profilesOf, type DutyMeaning, type DutyProfile, type TplProfile } from '../model/tplStore';

/** The id of the one profile of kind 'duties'. */
export const DUTY_PROFILE_ID = 'duties-1';
/** The saved profile of the duty check of the unit, or null. */
export const dutyProfileOf = (settings: Pick<Settings, 'tplProfiles'> | undefined): TplProfile | null =>
  profilesOf(settings).find((p) => p.kind === 'duties') ?? null;

/** The value in `unitCodes`: a post | «kind:<kind>» | «abs» (a status, not a service) | «ignore». */
export const aliasOf = (m: DutyMeaning): string =>
  m.t === 'seat' ? m.k : m.t === 'kind' ? 'kind:' + m.kind : m.t === 'status' ? 'abs' : 'ignore';
/** The table `unitCodes` of a profile: codeKey → alias. */
export const codesOf = (d: DutyProfile | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(d?.codes || {}).map(([k, m]) => [k, aliasOf(m)]));
/** The other way: which code the unit writes for each post / kind (the first one that is set). */
export function outOf(d: DutyProfile | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of Object.values(d?.codes || {})) {
    if (m.t === 'seat' && !(m.k in out)) out[m.k] = m.text;
    else if (m.t === 'kind' && !('kind:' + m.kind in out)) out['kind:' + m.kind] = m.text;
  }
  return out;
}
/** The settings for the calculation of a grid of another unit (the same object when it is not one). */
export function unitSettings(settings: Settings, b?: { unit?: boolean }): Settings {
  if (!b?.unit) return settings;
  const d = dutyProfileOf(settings)?.duty;
  return { ...settings, unitCodes: codesOf(d), unitOut: outOf(d) };
}
/** The state with `unitSettings` (the same object when the binding is not of another unit). */
export function withUnit(s: AppState, b?: { unit?: boolean }): AppState {
  if (!b?.unit) return s;
  return { ...s, settings: unitSettings(s.settings, b) };
}
export { codeKey };
