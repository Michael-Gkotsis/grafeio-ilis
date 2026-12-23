// The window «Νέοι βαθμοί 2027» (approved picture m1).
//
// Purpose: `NewRanksDialog`: «Ισχύουν από», one line for each person with a rank from before 2027, what happens when the
//   button is pressed. ONE command `setNewRanks`, one undo.
// Does NOT: hold state (model/useNewRanks.ts) or the rules (model/view.ts).
// Owner layer: renderer/features/new-ranks. Covering test: test/ranks-next-screen.test.ts.
import { useMemo } from 'react';
import { rankGroups } from '../../../../core/people/rankGroups';
import { listOf } from '../../../../core/people/ranks';
import { HK } from '../../../../shared/unit';
import { fnShown } from '../../../shared/lib/functions';
import { FekLink } from '../../../shared/model';
import { Button, DateField, Dialog, Why, type ValueEvent } from '../../../shared/ui';
import { useNewRanks } from '../model/useNewRanks';
import { canSwitchOff, countsText, saveLabel } from '../model/view';
import { NewRankRow } from './NewRankRow';

/** Props of `NewRanksDialog`. */
export interface NewRanksDialogProps {
  onClose: () => void;
}

/** The window. It opens whole-screen: the table has six columns. */
export function NewRanksDialog({ onClose }: NewRanksDialogProps) {
  const m = useNewRanks(onClose);
  const lists = m.state.settings.lists;
  const hkai = fnShown(m.state.settings, 'hkai');
  const groups = useMemo(() => rankGroups(listOf(lists, 'cadreRanks')), [lists]);
  const footer = (
    <>
      <span className="nranks__count">{countsText(m.rows)}</span>
      {canSwitchOff(m.state.settings) && (
        <Button variant="ghost" data-tip="Φεύγει η δουλειά από το «Σήμερα»" onClick={m.switchOff}>
          Δεν το χρειάζομαι
        </Button>
      )}
      <Why text={m.why} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={!!m.why} why={m.why} onClick={m.save}>
        {saveLabel(m.from, m.today)}
      </Button>
    </>
  );
  return (
    <Dialog title="Νέοι βαθμοί 2027" size="full" dirty={m.dirty} onClose={onClose} footer={footer}>
      <div className="nranks">
        <div className="nranks__from">
          <label className="field__label" htmlFor="nranks-from">
            Ισχύουν από
          </label>
          <DateField
            id="nranks-from"
            value={m.from}
            onChange={(e: ValueEvent) => m.setFrom(e.target.value)}
            clearable
          />
          <FekLink id="ranks" tipOnly />
        </div>
        {m.rows.length === 0 ? (
          <p className="nranks__empty">Κανένα στέλεχος δεν έχει βαθμό από πριν από το 2027.</p>
        ) : (
          <table className="nranks__table">
            <thead>
              <tr>
                {[
                  'Στέλεχος',
                  'Τώρα',
                  'Κατηγορία',
                  'Σειρά ή έτος',
                  'Νέος βαθμός',
                  ...(hkai ? ['Γραμμή ' + HK()] : []),
                ].map((h) => (
                  <th key={h} scope="col" className="nranks__th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.rows.map((row) => (
                <NewRankRow
                  key={row.person.key}
                  row={row}
                  groups={groups}
                  settings={m.state.settings}
                  hkai={hkai}
                  onChange={m.change}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Dialog>
  );
}
