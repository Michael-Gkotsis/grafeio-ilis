// One row of the «Κινήσεις» table.
// Purpose: `MRow`, a `memo` component: tick, weapon, who has it, then in «Εκτός τώρα» the hour it left and how long it
//   is out, else the reason, the exit and the entry; the note and the buttons «Άλλαξε» / «Είσοδος».
// Does NOT: write a move (the dialogs do) or decide which rows exist (model/useMoves.ts, model/movesLook.ts).
// Owner layer: renderer/pages/weapons. Why: new look, step 2; redraws only when something of its own changes.
// Covering test: test/screens-main.test.ts (weapons--moves), test/weapons-moves-screen.test.ts.
import { memo, type ChangeEvent, type CSSProperties } from 'react';
import { rkShort, rkText } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Badge, Button } from '../../../shared/ui';
import type { ArmRow } from '../../../../shared/armed';
import { fullName, shortName, type Person, type Settings, type WeaponMove } from '../../../../shared/domain';
import { rankTxt, weaponBack } from '../../../../shared/ranks';
import { isAuto, moveInCell, moveOutCell, seatTxt, weaponKey } from '../../../../shared/weapons';
import { moveWhen, outFor } from '../model/movesLook';

/** Props of `MRow`. The callbacks are stable, so the `memo` can hold. */
export interface MRowProps {
  m: WeaponMove;
  /** The absolute-position style of the virtual list. */
  style: CSSProperties;
  /** «Εκτός τώρα» (`true`) or a log view. */
  open: boolean;
  /** «Όλες»: a band above says the day of the exit, so the row writes only the hour. */
  dayBands: boolean;
  selected: boolean;
  pm: Map<number, Person>;
  lists: Settings['lists'];
  /** ISODate, local time. */
  today: string;
  /** `ΩΩ:ΛΛ` of today, for «Εκτός για». */
  now: string;
  /** A narrow window: no note column, the note is in the tip of the name. */
  narrow: boolean;
  onToggle: (id: string, shift?: boolean) => void;
  onIn: (ids: string[]) => void;
  onEdit: (m: WeaponMove) => void;
  onFix: (row: ArmRow) => void;
  onOpen: (pid: number) => void;
  /** «Υπηρεσίες» / «Στελέχη» are closed: the tips and the mark do not name them. */
  noGuard?: boolean;
  noCadre?: boolean;
}

/** The note of a row: in «Εκτός τώρα» the seat of an armed duty is here (the band says only «ΥΠΗΡΕΣΙΑ»). */
const noteOf = (m: WeaponMove, open: boolean) =>
  [isAuto(m) && (open ? m.reason : 'αυτόματα'), m.note].filter(Boolean).join(' · ');

/** Type, number and seat of the weapon. */
function WeaponCell({ m, own }: { m: WeaponMove; own?: Person }) {
  const seat = own ? seatTxt(own.rack, own.wpos) : '';
  // the type is on the person only for the weapon they hold today
  const type = own && m.weapon && weaponKey(own.weapon) === weaponKey(m.weapon) ? own.wtype || '' : '';
  if (!m.weapon && isAuto(m))
    return (
      <span className="wmoves__w">
        <Badge
          tone="bad"
          data-tip={'Ένοπλη υπηρεσία χωρίς αριθμό όπλου' + (own ? ': ο ' + rkShort(own) + ' δεν έχει' : '')}
        >
          Χωρίς όπλο
        </Badge>
      </span>
    );
  return (
    <span className="wmoves__w" data-tip={[type, m.weapon, seat && 'θέση ' + seat].filter(Boolean).join(' ')}>
      {type && type + ' '}
      <b>{m.weapon || '—'}</b>
      {seat && <small>{seat}</small>}
    </span>
  );
}

/** Rank, surname and name; «στέλεχος» and whose weapon he holds. */
function WhoCell({ m, pm, open, narrow, onOpen, noCadre }: MRowProps) {
  const p = pm.get(m.pid);
  const owner = isAuto(m) && m.row.owner !== m.pid ? pm.get(m.row.owner) : null;
  if (!p) return <span className="wmoves__who">—</span>;
  const note = narrow ? noteOf(m, open) : '';
  return (
    <span className="wmoves__who">
      <button
        type="button"
        className="linkish"
        data-tip={rkText(p, fullName, true) + (note ? ' · ' + note : '')}
        onClick={() => onOpen(p.id)}
      >
        {rankTxt(p)} <b>{p.last}</b> {p.first}
      </button>
      {p.cid && !noCadre && (
        <Badge tone="outline" data-tip="Στέλεχος σε ένοπλη υπηρεσία: το όπλο του είναι από την κάρτα στελέχους">
          στέλεχος
        </Badge>
      )}
      {owner && isAuto(m) && (
        <small
          data-tip={
            'Όπλο της θέσης (' + m.row.label + '): το έχει βγάλει ο ' + shortName(owner) + ' και περνά από χέρι σε χέρι'
          }
        >
          {'κρατά το όπλο του '}
          {shortName(owner)}
        </small>
      )}
    </span>
  );
}

/** «Βγήκε», and then «Εκτός για» or the reason and «Μπήκε». */
function TimeCells({ m, open, dayBands, today, now, lists }: MRowProps) {
  const post = isAuto(m) && m.row.mode === 'post';
  // under a day band the exit is only an hour, and the entry names a day only when it is another one
  const base = dayBands ? m.outDay : today;
  const out = (
    <span className="wmoves__num" data-tip={post ? moveOutCell(m) : undefined}>
      {moveWhen(m.outDay, m.outTime, base)}
    </span>
  );
  if (open) {
    const d = outFor(m, today, now);
    return (
      <>
        {out}
        <span
          className={cx('wmoves__num', d.bad && 'wmoves__bad')}
          data-tip={isAuto(m) ? 'Η ώρα που προβλέπεται από τις υπηρεσίες: ' + moveInCell(m) : undefined}
        >
          {d.text}
        </span>
      </>
    );
  }
  // an armed duty that still runs: the hour is the planned end, the weapon is not in yet
  const planned = isAuto(m) && !!m.inDay && m.inDay + ' ' + (m.inTime || '') > today + ' ' + now;
  const back = m.inDay ? m.inReason || weaponBack(m.reason, lists) : '';
  return (
    <>
      <span data-tip={m.reason}>{m.reason}</span>
      {out}
      {m.inDay ? (
        <span
          className="wmoves__num"
          data-tip={[post && moveInCell(m), back, isAuto(m) && 'η ώρα που προβλέπεται'].filter(Boolean).join(' · ')}
        >
          {planned && 'ως '}
          {moveWhen(m.inDay, m.inTime || '', base)}
        </span>
      ) : (
        <span className="wmoves__still">Εκτός</span>
      )}
    </>
  );
}

/** The tip of the note of an automatic line. */
const autoTip = (noGuard?: boolean) =>
  noGuard
    ? 'Βγαίνει αυτόματα: οι ώρες μπαίνουν μόνες τους'
    : 'Βγαίνει από τις ένοπλες υπηρεσίες: οι ώρες μπαίνουν μόνες τους (Υπηρεσίες › Ρύθμιση, Κανόνες)';

/** One move. */
export const MRow = memo(function MRow(props: MRowProps) {
  const { m, style, open, selected, pm, narrow, onToggle, onIn, onEdit, onFix, noGuard } = props;
  const p = pm.get(m.pid);
  const auto = isAuto(m);
  const note = noteOf(m, open);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role, the rows are positioned by the virtual list
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    <div className={cx('wtab__row', selected && 'is-ticked', auto && 'is-auto')} style={style} role="row">
      <span>
        {!auto && (
          <input
            type="checkbox"
            className="ui-check"
            aria-label={'Επιλογή ' + (p ? rkShort(p) : m.weapon)}
            checked={selected}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onToggle(m.id, !!(e.nativeEvent as MouseEvent).shiftKey)}
          />
        )}
      </span>
      <WeaponCell m={m} own={auto ? pm.get(m.row.owner) : p} />
      <WhoCell {...props} />
      <TimeCells {...props} />
      {!narrow && (
        <span
          className="wmoves__note"
          data-tip={[auto && autoTip(noGuard), note].filter(Boolean).join(' · ') || undefined}
        >
          {note}
        </span>
      )}
      <span className="wmoves__acts">
        <Button
          size="sm"
          variant="outline"
          className="wst__btn"
          onClick={() => (isAuto(m) ? onFix(m.row) : onEdit(m))}
          data-tip={auto ? 'Άλλαξε την ώρα εξόδου ή εισόδου, με λόγο' : 'Ώρες, λόγοι, παρατήρηση, ή σβήσιμο'}
        >
          Άλλαξε
        </Button>
        {!auto && !m.inDay && (
          <Button size="sm" variant="outline" className="wst__btn" data-moves-row-in="" onClick={() => onIn([m.id])}>
            Είσοδος
          </Button>
        )}
      </span>
    </div>
  );
});
