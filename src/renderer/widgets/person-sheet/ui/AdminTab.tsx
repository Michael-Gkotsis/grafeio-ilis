// The «Διοικητικά» tab of the soldier sheet (PR 2.31, M-13).
// Purpose: `AdminTab` shows the office items of the soldier: ΑΣΜ, ΕΣΣΟ, «Ήρθε»,
//   «Αποσπασμένος», the block «Θητεία και απόλυση» (G2 part 5), then ΕΚΕ, specialty, IBAN, ΑΜΚΑ and ΑΦΜ (the `part="admin"` of `PersonalTab`).
// Does NOT: change any value or its place in the data: it only moves what «Στοιχεία» and «Προσωπικά» showed. Edits go through
//   «Άλλαξε» and the fields of `PersonalTab`, as before.
// Owner layer: renderer/widgets/person-sheet. Why: «Στοιχεία» keeps what the daily work needs (Michael 15/12, M-13).
// Covering test: test/pr231-admin-tab.test.ts.
import { Fragment } from 'react';
import { dmy } from '../../../../shared/dates';
import type { Person, Settings } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import { OwnBlock } from '../../../features/own-fields';
import { PersonalTab } from '../../../features/personal-data';
import { rkShort } from '../../../entities/person';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { awayRows } from '../model/awayRows';
import { DischargeBlock } from './DischargeBlock';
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

/** The tab: a component because it holds `PersonalTab`, which keeps its own draft per soldier. */
export function AdminTab({ p, settings }: { p: Person; settings: Settings }) {
  const unit = isUnit(settings);
  const { state, today } = useStore();
  return (
    <>
      <dl className="kv">
        {row('ΑΣΜ', p.asm, true)}
        {row('ΕΣΣΟ', p.essos)}
        {unit && row('Ήρθε', cameTxt(p))}
        {row('Αποσπασμένος', p.attached ? 'Ναι' : 'Όχι')}
        {awayRows(state, p, today).map((a) => (
          <Fragment key={a.label}>{row(a.label, a.text)}</Fragment>
        ))}
      </dl>
      {unit && <DischargeBlock p={p} />}
      {fnShown(settings, 'records.leave') && <LeaveBlock p={p} />}
      <PersonalTab key={p.id} who={{ pid: p.id }} rec={p} part="admin" />
      <OwnBlock key={'own' + p.id} who="p" tab="admin" personKey={'p:' + p.id} title={rkShort(p)} />
    </>
  );
}
