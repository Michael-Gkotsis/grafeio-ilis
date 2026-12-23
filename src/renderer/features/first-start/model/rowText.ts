// The words of the row «Οδηγός πρώτου ανοίγματος» of «Ρυθμίσεις › Αρχή».
//
// Purpose: `firstStartRow` = how many steps the wizard asks with the saved functions, and their names.
// Does NOT: open the wizard.
// Owner layer: renderer/features/first-start. Why: the row must count the same steps the wizard shows.
// Covering test: test/closed-first-start.test.ts.
import type { Settings } from '../../../../core/model/settings';
import { setupOf } from '../../../shared/lib/functions';
import { stepsOf } from './draft';

/** @returns the sentence under the title of the row */
export function firstStartRow(st: Pick<Settings, 'hide'>): string {
  const steps = stepsOf({ job: setupOf(st), savedHide: st.hide ?? [] });
  const names = steps.filter((s) => s.id !== 'check').map((s) => s.label.toLocaleLowerCase('el'));
  return (
    'Οι ' + steps.length + ' ερωτήσεις του πρώτου ανοίγματος: ' + names.join(', ') + '. Ξεκινά από τις τωρινές τιμές.'
  );
}
