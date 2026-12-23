// «Όρια του νόμου» of the card «Παραμεθόριος και θητεία»: the words and the command of each number.
//
// Purpose: `AWAY_FIELDS`, `awayText`, `awayCmd` (ONE `setSettings` of `awayLimits`, only what differs from the law),
//   `awayFek` («Άλλαξε από το ΦΕΚ: …»).
// Does NOT: draw (ui/sections/AwayLimitsBox.tsx) or hold the numbers (core/statuses/awayLimits.ts).
// Owner layer: renderer/pages/settings (pure, tested).
// Why: ΦΕΚ proposals 12 and 13 (Michael 23/12): the clerk can change each number; an empty box = no reminder.
// Covering test: test/away-limits-ui.test.ts.
import type { Fn } from '../../../shared/lib/functions';
import type { TipId } from '../../../shared/lib/fieldTips';
import type { Command } from '../../../../core/commands/types';
import type { Settings } from '../../../../core/model/settings';
import type { AwayLimits } from '../../../../core/model/awayLimits';
import { AWAY_KEYS, AWAY_LAW, AWAY_MAX, awayLimitsOf, type AwayKey } from '../../../../core/statuses/awayLimits';

export interface AwayField {
  key: AwayKey;
  label: string;
  /** The function the limit is about: the box shows only while it is open. */
  fn: Fn;
  /** The id of the field tip. */
  tip: TipId;
  /** The ΦΕΚ rule shown next to this box (core/fek/rules.ts). */
  fek?: string;
}

export const AWAY_FIELDS: readonly AwayField[] = [
  { key: 'aps', label: 'Απόσπαση', fn: 'records.kin', tip: 'unit.awayAps', fek: 'apsDays' },
  { key: 'apsMore', label: 'Απόσπαση με απόφαση', fn: 'records.kin', tip: 'unit.awayApsMore' },
  { key: 'dia', label: 'Διάθεση', fn: 'records.kin', tip: 'unit.awayDia' },
  { key: 'abs', label: 'Απουσία', fn: 'records.med', tip: 'unit.awayAbs', fek: 'absence' },
  {
    key: 'absNew',
    label: 'Απουσία: νέος στρατιώτης ή δεν γύρισε στην ώρα του',
    fn: 'records.med',
    tip: 'unit.awayAbsNew',
  },
];

/** The box of a number; '' = no reminder. */
export const awayText = (s: Pick<Settings, 'awayLimits'>, key: AwayKey): string => String(awayLimitsOf(s)[key] ?? '');

/** ONE `setSettings` for a typed text ('' = no reminder); null when nothing changes or it is no number. */
export function awayCmd(s: Pick<Settings, 'awayLimits'>, key: AwayKey, text: string): Command | null {
  const t = text.trim();
  if (t === awayText(s, key) || (t && !(/^\d{1,3}$/.test(t) && Number(t) >= 1 && Number(t) <= AWAY_MAX))) return null;
  const value = t === '' ? null : Number(t);
  const now = awayLimitsOf(s);
  const next: AwayLimits = Object.fromEntries(
    AWAY_KEYS.map((k) => [k, k === key ? value : now[k]] as const).filter(([k, v]) => v !== AWAY_LAW[k]),
  );
  const field = AWAY_FIELDS.find((f) => f.key === key);
  return {
    t: 'setSettings',
    settings: { awayLimits: Object.keys(next).length ? next : undefined },
    text: 'όριο του νόμου, ' + field?.label + ': ' + (t || 'χωρίς υπενθύμιση'),
  };
}

/** «Άλλαξε από το ΦΕΚ: 45 → 30»; null while the unit uses the number of the law. */
export function awayFek(s: Pick<Settings, 'awayLimits'>, key: AwayKey): string | null {
  const now = awayLimitsOf(s)[key];
  return now === AWAY_LAW[key] ? null : 'Άλλαξε από το ΦΕΚ: ' + AWAY_LAW[key] + ' → ' + (now ?? 'χωρίς υπενθύμιση');
}
