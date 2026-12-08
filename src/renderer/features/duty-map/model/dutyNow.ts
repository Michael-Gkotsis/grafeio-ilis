// What the user has said about the columns and the codes of a duty check of another unit, and the answer shown now.
//
// Purpose: `TONE` (the badges), `Step` (the three steps of the screen), `answerOf` (the answer of one code now: the
//   user's choice, else the profile's, else the app's sure one), `meaningValue`-like list values for a choice.
// Does NOT: change a choice or read a file (`useDutyChoices` holds the choices).
// Owner layer: renderer/features/duty-map (pure: no React).
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts); the badges, the tabs and the trial all show the same
//   state, so it is computed in one place.
// Covering test: test/duty-unit-grid.test.ts.
import type { CodeView } from '../../../../core/excel-in/dutyGrid';
import type { TplCreate } from '../../../../core/excel-in/tplMap';
import type { DutyMeaning } from '../../../../core/model/tplStore';

/** The steps of the screen. */
export type Step = 'cols' | 'words' | 'try';
/** A badge: the tone of `Badge` and its label. */
export interface BadgeSpec {
  tone: string;
  label: string;
}
/** The badge of each state of a code or a column. */
export const TONE: Record<string, BadgeSpec> = {
  sure: { tone: 'ok', label: 'Σίγουρο' },
  suggest: { tone: 'warn', label: 'Πρόταση' },
  unknown: { tone: 'bad', label: 'Δεν το ξέρω' },
  mine: { tone: 'info', label: 'Το όρισες εσύ' },
  ignored: { tone: 'outline', label: 'Το αφήνω' },
};
/** What the user made with «Δημιουργία» for a code: a new service or a new status (only services are made by the app). */
export type DutyCreate =
  | (TplCreate & { k: 'service' } & { as: 'service' })
  | { k: 'status'; name: string; as: 'status' };

/** The value of a meaning in the list of the code (`seat:Θ1`, `kind:th`, `status:ΕΥ`, `ignore`). */
export const valueOfMeaning = (m: DutyMeaning): string =>
  m.t === 'seat' ? 'seat:' + m.k : m.t === 'kind' ? 'kind:' + m.kind : m.t === 'status' ? 'status:' + m.id : 'ignore';

/** The answer for a code now: what is in the list, and its state. */
export function answerOf(
  v: CodeView,
  choices: Record<string, DutyMeaning | null>,
  creates: Record<string, DutyCreate>,
): { state: string; value: string } {
  if (creates[v.key]) return { state: 'mine', value: '' };
  const ch = choices[v.key];
  if (ch) return { state: ch.t === 'ignore' ? 'ignored' : 'mine', value: valueOfMeaning(ch) };
  if (ch === null) return { state: 'unknown', value: '' };
  return { state: v.state, value: v.value };
}
