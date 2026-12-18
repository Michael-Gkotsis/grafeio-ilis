// The «Διοικητικά» tab of the soldier sheet (PR 2.31, M-13).
// Purpose: `AdminTab` shows the office items of the soldier: ΑΣΜ, ΕΣΣΟ, «Ήρθε», months of service and the approximate discharge,
//   «Αποσπασμένος», then ΕΚΕ, specialty, IBAN, ΑΜΚΑ and ΑΦΜ (the `part="admin"` of `PersonalTab`).
// Does NOT: change any value or its place in the data: it only moves what «Στοιχεία» and «Προσωπικά» showed. Edits go through
//   «Άλλαξε» and the fields of `PersonalTab`, as before.
// Owner layer: renderer/widgets/person-sheet. Why: «Στοιχεία» keeps what the daily work needs (Michael 15/12, M-13).
// Covering test: test/pr231-admin-tab.test.ts.
import { dmy } from '../../../../shared/dates';
import type { Person, Settings } from '../../../../shared/domain';
import { dischargeLabel, essoMonthsOf, isUnit, personDischarge } from '../../../../shared/mode';
import { PersonalTab } from '../../../features/personal-data';
import { LeaveBlock } from './LeaveBlock';

/** One row of the list; an empty value shows «—». */
const row = (label: string, value: string, num = false) => (
  <>
    <dt>{label}</dt>
    <dd className={num ? 'num' : undefined}>{value || '—'}</dd>
  </>
);

/** «Ήρθε»: the day and, when known, where from (unit mode only). */
const cameTxt = (p: Person) => (p.inOn ? dmy(p.inOn) + (p.came ? ' από ' + p.came : '') : '');

/** «Απόλυση περίπου» with the months of service (unit mode); '' when it cannot be told. */
function dischargeTxt(settings: Settings, p: Person): string {
  const d = isUnit(settings) ? personDischarge(p, essoMonthsOf(settings)) : null;
  return d ? dischargeLabel(d) : '';
}

/** The tab: a component because it holds `PersonalTab`, which keeps its own draft per soldier. */
export function AdminTab({ p, settings }: { p: Person; settings: Settings }) {
  const unit = isUnit(settings);
  return (
    <>
      <dl className="kv">
        {row('ΑΣΜ', p.asm, true)}
        {row('ΕΣΣΟ', p.essos)}
        {unit && row('Ήρθε', cameTxt(p))}
        {unit && row('Μήνες θητείας', p.serve === 9 ? '9' : '12')}
        {unit && row('Απόλυση περίπου', dischargeTxt(settings, p))}
        {row('Αποσπασμένος', p.attached ? 'Ναι' : 'Όχι')}
      </dl>
      <LeaveBlock p={p} />
      <PersonalTab key={p.id} who={{ pid: p.id }} rec={p} part="admin" />
    </>
  );
}
