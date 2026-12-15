// The list of the ends: a head row and one row per end, tinted and striped by how close the end is (B19).
// Purpose: `EndsList` draws the rows and the two buttons of each: «Θύμισέ μου» and the action of the record («Παράταση…» or «Άνοιξε»).
// Does NOT: find the rows (core/ends), open a window itself (the callbacks do) or hold state.
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): the tint and the stripe are palette tokens `--end-1…5`; the strength
//   says how close the end is; a red row ended and wants an answer.
// Covering test: test/pe1-ends-screen.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { EndRow } from '../../../../core/ends/types';
import type { Settings } from '../../../../core/model/settings';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { dayText, dayWord, rowAction, warnText, whatText, whoCell } from '../model/view';

/** Props of `EndsList`. */
export interface EndsListProps {
  rows: EndRow[];
  today: ISODate;
  onRemind: (row: EndRow) => void;
  onOpen: (row: EndRow) => void;
  /** Opens the card of the first person of the row (the late rows). */
  onCard: (row: EndRow) => void;
}

/** One row of the list. */
function EndLine({
  r,
  today,
  onRemind,
  onOpen,
  onCard,
  rooms,
}: { r: EndRow; today: ISODate; rooms: Settings['rooms'] } & Pick<EndsListProps, 'onRemind' | 'onOpen' | 'onCard'>) {
  const who = whoCell(r, { rooms });
  const act = rowAction(r);
  return (
    <li className={'ends__row ends__row--s' + r.step + (r.late ? ' ends__row--late' : '')} data-step={r.step}>
      <div className="ends__when">
        <b>{dayWord(r, today)}</b>
        <small>{dayText(r.day)}</small>
      </div>
      <div className="ends__who">
        <b>{who.text}</b>
        {who.sub && <small>{who.sub}</small>}
      </div>
      <div className="ends__what">{whatText(r)}</div>
      <div className={'ends__warn' + (r.late ? ' ends__warn--late' : '')}>{warnText(r)}</div>
      <div className="ends__acts">
        {r.late ? (
          <Button size="sm" variant="outline" onClick={() => onCard(r)}>
            Άνοιξε
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => onRemind(r)}>
            Θύμισέ μου
          </Button>
        )}
        {!(r.late && act.label === 'Άνοιξε') && (
          <Button size="sm" variant="outline" onClick={() => onOpen(r)}>
            {act.label}
          </Button>
        )}
      </div>
    </li>
  );
}

/** The ends, in the order the rows came in (late first, then by day). */
export function EndsList({ rows, today, onRemind, onOpen, onCard }: EndsListProps) {
  const rooms = useStore().state.settings.rooms;
  return (
    <ul className="ends__list">
      <li className="ends__head" aria-hidden="true">
        <span>Λήγει</span>
        <span>Ποιος</span>
        <span>Τι</span>
        <span>Ειδοποίηση</span>
        <span />
      </li>
      {rows.map((r) => (
        <EndLine key={r.key} r={r} today={today} rooms={rooms} onRemind={onRemind} onOpen={onOpen} onCard={onCard} />
      ))}
    </ul>
  );
}
