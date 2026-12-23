// The list editor: the lists the forms and the Excel drop-downs offer (ranks, specialties, medicals…), as one card.
// Purpose: `ListEditor` (was `ListsCard`, Michael 13/10): the basic items are hidden, never deleted; the own ones are
//   deleted only if nobody has them. Each own item says explicitly how it counts (ΗΚΑΙ row or column, penalty text).
//   `ids` fixes which lists it offers: Ρυθμίσεις › Λίστες offers the general ones, each page of «Καταστάσεις» its own.
// Does NOT: hold state (model/useLists.ts) or the rules (model/listsView.ts, model/listsPlans.ts).
// Owner layer: renderer/features/list-edit. Why: PA.1 (Michael 15/12): a page may not import another page, so the editor
//   moved down from pages/settings; the markup, keys and text nodes are the same as in the old card.
// Covering test: test/screens-settings-guide.test.ts, test/lists.test.ts, test/pa1-lists-tab.test.ts.
import { LIST_NAME, type ListId } from '../../../../shared/ranks';
import { useCardJump } from '../../../shared/model/useCardJump';
import { Card, Select, type ValueEvent } from '../../../shared/ui';
import { listHelp } from '../model/listsView';
import { useLists } from '../model/useLists';
import { addError, addRow } from './ListAddForm';
import { LeaveRules } from './LeaveRules';
import { PunLevels } from './PunLevels';
import { rankHead } from './RankRow';
import { baseLeaveRows, listRow } from './ListRow';
import { current } from '../model/listsView';
import { rowOpen } from '../model/listsShown';

/** Props of {@link ListEditor}. */
export interface ListEditorProps {
  /** The lists the editor offers; missing = every list. With one list the choice box is not drawn. */
  ids?: readonly ListId[];
  /** Title of the card; default «Λίστες». */
  title?: string;
}

/**
 * The «Λίστες» card.
 * @param ids - lists to offer (order of the general list, not of this array)
 */
export function ListEditor({ ids: only, title = 'Λίστες' }: ListEditorProps) {
  const m = useLists(only);
  useCardJump();
  const { id, ids, rows } = m;
  const ranks = id === 'soldierRanks' || id === 'cadreRanks';
  return (
    <Card
      title={title}
      actions={
        ids.length > 1 || !only ? (
          <Select
            className="ui-select"
            aria-label="Ποια λίστα"
            value={id}
            onChange={(e: ValueEvent) => m.select(e.target.value as typeof id)}
          >
            {ids.map((v) => (
              <option key={v} value={v}>
                {LIST_NAME[v]}
              </option>
            ))}
          </Select>
        ) : undefined
      }
    >
      <p className="note" style={{ marginTop: 0 }}>
        {listHelp(m.shows)[id]}
        {id === 'siUnarmed'
          ? ' Όποιο βασικό απενεργοποιήσεις δεν ισχύει πια.'
          : ' Ό,τι κρύψεις δεν προτείνεται πια, αλλά όσοι το έχουν ήδη το κρατούν.'}
        {id === 'soldierRanks' || id === 'origins' || id === 'specs'
          ? ' Στο Excel η λίστα μπαίνει με την επόμενη εγγραφή ή με «Ενημέρωση Excel».'
          : ''}
      </p>
      <ul className={ranks ? 'lranks' : 'hist'}>
        {ranks && rankHead(m.shows.hkai)}
        {rows.filter((r) => rowOpen(id, current(id, r, m.lists), m.shows)).map((r) => listRow(m, r))}
        {baseLeaveRows(m)}
      </ul>
      {addRow(m)}
      {addError(m)}
      {id === 'leaveKinds' && <LeaveRules />}
      {id === 'punKinds' && <PunLevels />}
    </Card>
  );
}
