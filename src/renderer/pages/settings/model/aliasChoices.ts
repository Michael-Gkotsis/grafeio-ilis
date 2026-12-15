// The choices of «Κωδικοί που δεν αναγνωρίστηκαν» of the duty-check import: the own services and the saved answers.
// Purpose: `serviceChoices` (the own services an old duty can go to, as `svc:b:<id>` values), `savedAliases` (the
//   answers saved earlier, to show and change them) and `aliasWords` (the value in words).
// Does NOT: read a sheet, save a choice (ui/sections/DutyAliases.tsx runs `setSettings`) or draw anything.
// Owner layer: renderer/pages/settings. Why: PR 2.20 (P-021, P-036): the choice «Άλλη υπηρεσία (π.χ. πύλη)» did not name
//   the duty, so ΠΥΛΗ and ΚΑΨΙΜΙ looked the same and did not count in their own columns; a saved choice could not be seen.
// Covering test: test/pr220-old-duties.test.ts.
import { codeKey, everyBlock, KIND_NAME, type AppState, type DutyKind } from '../../../../shared/domain';
import { postBy } from '../../../../shared/rules';

/** An own service that an old duty without a seat can go to. */
export interface ServiceChoice {
  value: string;
  name: string;
}

/**
 * The own services (first versions, not deleted) as values `svc:b:<id>`; a duty that goes there counts in the column
 * of that service.
 */
export function serviceChoices(state: AppState): ServiceChoice[] {
  return everyBlock(state.settings)
    .filter((b) => b.custom && !b.gone)
    .map((b) => ({ value: 'svc:b:' + b.id, name: b.name }));
}

/** A saved answer in words: «Δεν είναι υπηρεσία», «ΠΥΛΗ (χωρίς θέση)», a kind without a seat or a seat. */
export function aliasWords(state: AppState, v: string): string {
  if (v === 'ignore') return 'Δεν είναι υπηρεσία';
  if (v.startsWith('svc:')) return (serviceChoices(state).find((x) => x.value === v)?.name || '?') + ' (χωρίς θέση)';
  if (v.startsWith('kind:')) return (KIND_NAME[v.slice(5) as DutyKind] || '?') + ' (χωρίς θέση)';
  return postBy(state, v)?.label || v;
}

/** The answers saved earlier that are not asked now: `[code, value]`, by code. */
export function savedAliases(state: AppState, asked: string[]): [string, string][] {
  const skip = new Set(asked.map((c) => codeKey(c)));
  return Object.entries(state.settings.dutyCodeAliases || {})
    .filter(([k]) => !skip.has(k))
    .sort((a, b) => a[0].localeCompare(b[0]));
}
