// The line of a month that started in the old series (PR 2.2, P-264).
//
// Purpose: `seriesNote` says, for a month that holds the first day of the running series, which days belong to the old series.
// Does NOT: read the old series (it is in its archive) or change any paper.
// Owner layer: core/esso (pure: no fs, no Electron, no React).
// Why: after a new series the days before it are empty for the men who left; nothing said where those days are.
// Covering test: test/pr22-esso-stay.test.ts.
import { dm } from '../lib/dates';
import type { Settings } from '../model/settings';

/**
 * «Η σειρά άλλαξε 26/01. Οι μέρες 1–25 όσων έφυγαν είναι στην παλιά σειρά.»
 * @param ym the month shown, `YYYY-MM`
 * @returns the sentence, or '' when the series started before this month, after it, or on its first day
 */
export function seriesNote(settings: Pick<Settings, 'essos'>, ym: string): string {
  const from = settings.essos?.from;
  if (!from || from.slice(0, 7) !== ym || from.slice(8, 10) === '01') return '';
  const last = +from.slice(8, 10) - 1;
  return (
    'Η σειρά άλλαξε ' +
    dm(from) +
    '. Οι μέρες ' +
    (last === 1 ? '1' : '1–' + last) +
    ' όσων έφυγαν είναι στην παλιά σειρά.'
  );
}
