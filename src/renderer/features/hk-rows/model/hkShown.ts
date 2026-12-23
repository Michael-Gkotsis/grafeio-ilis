// The words and fields of the «ΗΚΑΙ» set-up cards that serve a function, when that function is closed.
//
// Purpose: `typeColKeys`, `typeColsHelp`, `goneUsers`, `rowMembers`.
// Does NOT: change a stored column or a saved choice (the cards keep what they do not draw) or any paper.
// Owner layer: renderer/features/hk-rows (pure). Why: one place decides, the cards ask (@decision Michael 23/12).
// Covering test: test/closed-reports.test.ts.
import type { TypeKey } from '../../../../shared/domain';
import type { Settings } from '../../../../core/model/settings';
import { fnShown, sidesOf, statusFn } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';

type Hide = Pick<Settings, 'hide'>;

/** The base statuses that have a column to choose, in the order of the card. */
const TYPE_COL_KEYS: TypeKey[] = ['EY', 'PUN', 'NOS', 'LEAVE', 'HON', 'SICK', 'AGN', 'LIP', 'ADK'];

/** The statuses of the open functions that have a column to choose. */
export const typeColKeys = (st: Hide): TypeKey[] => TYPE_COL_KEYS.filter((k) => fnShown(st, statusFn({ type: k })));

/** The help of «Στήλη ΗΚΑΙ ανά κατάσταση» about the own kinds of leave; '' with the leaves closed. */
export const typeColsHelp = (st: Hide): string =>
  fnShown(st, 'records.leave') ? ' Οι άδειες δικού σου είδους έχουν τη στήλη τους στις Λίστες › Είδη άδειας.' : '';

/** What can use a column that is going away, for the warning before the save. */
export const goneUsers = (st: Hide): string =>
  [fnShown(st, 'guard') && 'υπηρεσίες', fnShown(st, 'records.leave') && 'είδη άδειας', 'δηλώσεις']
    .filter(Boolean)
    .join(', ');

/** Who counts in a row of the «ΗΚΑΙ» by their rank; with one side closed only the other. */
export function rowMembers(st: Hide): string {
  const sides = sidesOf(st);
  const who = joinWords(
    [sides !== 'p' && 'Στελέχη', sides !== 'c' && (sides === 'p' ? 'Στρατιώτες' : 'στρατιώτες')],
    'και',
  );
  return (
    who +
    ' με αυτούς τους βαθμούς μετρούν σε αυτή τη γραμμή' +
    (sides === 'p' ? '.' : ' (τα στελέχη μετακινούνται μόνα τους).')
  );
}
