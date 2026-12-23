// The line under an own row of the «Λόγοι κίνησης» list: what the reason does and its code in the grids.
// Purpose: `moveWhyLine`, a plain function the list row calls (like `subUnitTools`).
// Does NOT: save anything itself (model/useLists.ts `setCodeOf`; the «Μετρά ως» choice is the row's Select).
// Owner layer: renderer/features/list-edit (moved from pages/settings by PA.1). Why: @decision Michael 1/12 (main #428): a move reason chooses how the soldier
//   counts while away and has a code in the Ημερολόγιο κωλυομένων and the Έλεγχος υπηρεσιών; kept out of ListRow.tsx
//   for its size.
// Covering test: test/kinisi-logoi-kodikoi.test.ts (the rules); the look: rewrite-port/screens/428.
import type { FocusEvent, KeyboardEvent } from 'react';
import { MOVE_CODE_MAX, moveCodeDefault, moveEffect, type ListRow } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { effectSaid } from '../model/listsShown';
import type { useLists } from '../model/useLists';

type ListsModel = ReturnType<typeof useLists>;

const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') e.currentTarget.blur();
};

/** What an own move reason does, in one line, and the box of its code (empty = made from the name). */
export function moveWhyLine(m: ListsModel, r: ListRow) {
  if (m.id !== 'moveWhys' || r.builtin || r.hidden) return null;
  return (
    <div className="lists__lt">
      {m.shows.hkai && (
        <span className="lists__prev">
          <b>{effectSaid(moveEffect(r.name, m.lists, HK()), m.shows)}</b>
        </span>
      )}
      <input
        key={r.name + '|' + (r.code || '')}
        className="ui-input lists__code"
        maxLength={MOVE_CODE_MAX}
        aria-label={'Κωδικός στα πλέγματα: ' + r.name}
        data-tip={
          'Κωδικός στο Ημερολόγιο κωλυομένων' +
          (m.shows.guard ? ' και στον Έλεγχο υπηρεσιών' : '') +
          ' τις μέρες που λείπει. Κενό = από το όνομα'
        }
        placeholder={moveCodeDefault(r.name)}
        defaultValue={r.code || ''}
        onBlur={(e: FocusEvent<HTMLInputElement>) => m.setCodeOf(r, e.target.value)}
        onKeyDown={blurOnEnter}
      />
    </div>
  );
}
