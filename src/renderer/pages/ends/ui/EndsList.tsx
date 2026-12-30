// The list of the ends: a head row and one row per end, tinted and striped by how close the end is (B19).
// Purpose: `EndsList` draws the rows and the two buttons of each: «Θύμισέ μου» and the action of the record («Παράταση…» or «Άνοιξε»).
//   While another office's records are shown there is no reminder and only the buttons of `readOnlyAction`; a total is
//   drawn in parts of `PART` rows, with its office next to each name.
// Does NOT: find the rows (core/ends) or open a window itself (the callbacks do).
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): the tint and the stripe are palette tokens `--end-1…5`; the strength
//   says how close the end is; a red row ended and wants an answer.
// Covering test: test/pe1-ends-screen.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { EndRow } from '../../../../core/ends/types';
import type { Settings } from '../../../../core/model/settings';
import { sidesOf } from '../../../shared/lib/functions';
import { Button } from '../../../shared/ui';
import { OfficeTag } from '../../../entities/person';
import { useReadOnly, useStore } from '../../../shared/model';
import { useState } from 'react';
import {
  actionShown,
  cardShown,
  dayText,
  dayWord,
  readOnlyAction,
  rowAction,
  warnText,
  whatText,
  whoCell,
} from '../model/view';

/** Props of `EndsList`. */
export interface EndsListProps {
  rows: EndRow[];
  today: ISODate;
  onRemind: (row: EndRow) => void;
  onOpen: (row: EndRow) => void;
  /** Opens the card of the first person of the row (the late rows). */
  onCard: (row: EndRow) => void;
}

type LineProps = { r: EndRow } & Pick<EndsListProps, 'onRemind' | 'onOpen' | 'onCard'>;

/** The buttons of a row; in a total or an office below only what reads or what becomes an order. */
function EndActs({ r, onRemind, onOpen, onCard }: LineProps) {
  const { settings } = useStore().state;
  const readOnly = useReadOnly();
  const orderable = !useReadOnly('order');
  const own = rowAction(r);
  const act = readOnly ? readOnlyAction(r, own, orderable) : own;
  const card = !!r.who[0] && cardShown(settings, r.who[0].cadre);
  // why: a card button opens the same card as the late rows do, so a late row never has two
  const isCard = act?.t === 'card';
  const shown = !!act && (act.t === 'card' ? card : actionShown(settings, act));
  return (
    <div className="ends__acts">
      {r.late ? (
        card && (
          <Button size="sm" variant="outline" onClick={() => onCard(r)}>
            Άνοιξε
          </Button>
        )
      ) : readOnly ? null : (
        <Button size="sm" variant="outline" onClick={() => onRemind(r)}>
          Θύμισέ μου
        </Button>
      )}
      {act && shown && !(r.late && act.label === 'Άνοιξε') && (
        <Button size="sm" variant="outline" onClick={() => (isCard ? onCard(r) : onOpen(r))}>
          {act.label}
        </Button>
      )}
    </div>
  );
}

/** One row of the list. */
function EndLine({ r, today, settings, ...acts }: LineProps & { today: ISODate; settings: Settings }) {
  const who = whoCell(r, { rooms: settings.rooms }, sidesOf(settings) !== 'c');
  return (
    <li className={'ends__row ends__row--s' + r.step + (r.late ? ' ends__row--late' : '')} data-step={r.step}>
      <div className="ends__when">
        <b>{dayWord(r, today)}</b>
        <small>{dayText(r.day)}</small>
      </div>
      <div className="ends__who">
        <b>{who.text}</b>
        <OfficeTag sub={r.office?.name} />
        {who.sub && <small>{who.sub}</small>}
      </div>
      <div className="ends__what">{whatText(r)}</div>
      <div className={'ends__warn' + (r.late ? ' ends__warn--late' : '')}>{warnText(r)}</div>
      <EndActs r={r} {...acts} />
    </li>
  );
}

/** How many rows of a total are drawn at a time (a brigade has many hundreds). */
const PART = 100;

/** The ends, in the order the rows came in (late first, then by day). */
export function EndsList({ rows, today, onRemind, onOpen, onCard }: EndsListProps) {
  const { settings, joined } = useStore().state;
  const [limit, setLimit] = useState(PART);
  const drawn = joined ? rows.slice(0, limit) : rows;
  const more = rows.length - drawn.length;
  return (
    <>
      <ul className="ends__list">
        <li className="ends__head" aria-hidden="true">
          <span>Λήγει</span>
          <span>Ποιος</span>
          <span>Τι</span>
          <span>Ειδοποίηση</span>
          <span />
        </li>
        {drawn.map((r) => (
          <EndLine
            key={r.key}
            r={r}
            today={today}
            settings={settings}
            onRemind={onRemind}
            onOpen={onOpen}
            onCard={onCard}
          />
        ))}
      </ul>
      {more > 0 && (
        <Button variant="outline" onClick={() => setLimit(limit + PART)}>
          Δείξε κι άλλες ({more})
        </Button>
      )}
    </>
  );
}
