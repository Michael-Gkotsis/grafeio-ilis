// The remarks of a row as short words after its state.
// Purpose: `RowNotes`: «αυτόματα», the status of the day and the remarks of `weaponNotes`, each with its tip.
// Does NOT: decide the remarks (model/view.ts). «Χωρίς θέση» is not a word here: the «Θέση» cell shows «—».
// Owner layer: renderer/pages/weapons. Why: new look, step 1 (badges became words; red words = a fault).
// Covering test: test/weapons-look-screen.test.ts, test/weapons-screen-notes.test.ts.
import { Fragment } from 'react';
import { cx } from '../../../shared/lib/cx';
import type { Person, Settings, Status } from '../../../../shared/domain';
import type { WeaponInfo } from '../../../../shared/weapons';
import { weaponNotes } from '../model/view';

/** Props of `RowNotes`. */
export interface RowNotesProps {
  p: Person;
  info: WeaponInfo;
  lists: Settings['lists'];
  pm: Map<number, Person>;
  statuses: Status[];
  date: string;
}

/** The words after the state: the fault words are red, information is grey. */
export function RowNotes({ p, info, lists, pm, statuses, date }: RowNotesProps) {
  const { autoTip, hint, items } = weaponNotes(p, info, lists, pm, statuses, date);
  return (
    <Fragment>
      {autoTip !== null && (
        <span className="wst__note wst__auto" data-tip={autoTip}>
          αυτόματα
        </span>
      )}
      {items
        .filter((n) => n.text !== 'Χωρίς θέση')
        .map((n) => (
          <span key={n.text} className={cx('wst__note', n.tone !== 'info' && 'wst__note--bad')} data-tip={n.tip}>
            {n.text}
          </span>
        ))}
      {hint && (
        <span className="wst__note" data-tip={hint.tip + ' (η κατάσταση της μέρας: δεν αλλάζει το όπλο)'}>
          {hint.text}
        </span>
      )}
    </Fragment>
  );
}
