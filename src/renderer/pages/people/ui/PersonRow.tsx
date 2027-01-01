// One soldier in the «Δυναμολόγιο»: a table row (desktop) and a card (phone).
// Purpose: `PersonRow` and `PersonCard`, the two `memo` components the VirtualList draws ~20 of.
// Does NOT: sort, filter or open the card: the list passes `onOpen` (one stable callback for all rows) and `st`.
// Owner layer: renderer/pages/people. Why: moved verbatim from screens/people.ts (Phase 6). They stay `memo` with the
//   same props, so a click on one row, or a scroll, redraws only the rows whose props changed.
// Covering test: test/perf.test.ts (rows in the page), test/screens-main.test.ts (markup), test/notes.test.ts.
import { memo, type CSSProperties, type KeyboardEvent } from 'react';
import { dmy, dmyy, type ISODate } from '../../../../shared/dates';
import { TYPES, plainName, type Person, type Settings, type Status, type TypeKey } from '../../../../shared/domain';
import { rankTxt, type UserLists } from '../../../../shared/ranks';
import { siOf, siShort } from '../../../../shared/si';
import { NoteDot, type NoteMark } from '../../../entities/note';
import { RkName } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Badge } from '../../../shared/ui';
import { ekeBadge } from '../../../../shared/mode';
import { notYet } from '../../../../core/people/leaving';
import { dm } from '../../../../core/lib/dates';
import { cardLine, longTip, stTxt } from '../model/view';

/** Props of {@link PersonRow}. */
export interface PersonRowProps {
  p: Person;
  /** Position in the shown list, from 1. */
  n: number;
  odd: boolean;
  /** The absolute-position style the VirtualList gives the row. */
  style: CSSProperties;
  /** `gridTemplateColumns` of the row. */
  grid: string;
  /** The leave / penalty shown in the extra column, only on those two filters. */
  st: Status | undefined;
  lists: UserLists | undefined;
  selected: boolean;
  onOpen: (id: number) => void;
  narrow: boolean;
  nm: NoteMark | undefined;
  /** Unit mode: the ΕΣΣΟ and «Ήρθε» cells after the room. */
  unit?: boolean;
  /** Unit mode: the «Λόχος/Ίλη» cell. */
  withSub?: boolean;
  /** Unit mode below 1600px: no «Πόστο» and «Ρόλος» cells. */
  noPR?: boolean;
  /** The day of the list, for the «Σε ΕΚΕ» badge (unit mode). */
  day?: ISODate;
  /** «Επιλογή» mode (PR 2.1): a tick box in the first cell; a click ticks instead of opening the card. */
  pick?: boolean;
  ticked?: boolean;
  onTick?: (id: number) => void;
  /** PD.2b: the series of a guest («2026 Δ΄»), only when the unit hosts two series; '' or missing = no mark. */
  ess?: string;
  /** «Εξοδούχοι» closed: no ΔΝ column. */
  noDn?: boolean;
  /** The texts of the own columns, one per line (a string, so an unrelated command redraws no row). */
  own?: string;
}

/** Unit mode cells: ΕΣΣΟ, «Ήρθε» (dd/mm/yy, with the full date and «από» in the tip) and the sub-unit. */
function unitCells(p: Person, withSub: boolean | undefined) {
  return (
    <>
      <span>{p.essos}</span>
      <span className="num" data-tip={p.inOn ? dmy(p.inOn) + (p.came ? ' από ' + p.came : '') : undefined}>
        {p.inOn ? dmyy(p.inOn) : ''}
      </span>
      {withSub && <span data-tip={p.sub && p.sub.length > 8 ? p.sub : undefined}>{p.sub || ''}</span>}
    </>
  );
}

/** A table row; Enter or a click opens the soldier's card. */
export const PersonRow = memo(function PersonRow({
  p,
  n,
  odd,
  style,
  grid,
  st,
  lists,
  selected,
  onOpen,
  narrow,
  nm,
  unit,
  withSub,
  noPR,
  day,
  pick,
  ticked,
  onTick,
  ess,
  noDn,
  own,
}: PersonRowProps) {
  const eke = unit && day ? ekeBadge(p, day) : null; // «Σε ΕΚΕ» (Michael 24/11): blue while it lasts, grey if it starts later
  const si = p.si ? siOf(p, lists).text : '';
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="row" as before
    <div
      className={cx('ptable__row', odd && 'is-odd', selected && 'is-sel')}
      style={{ ...style, gridTemplateColumns: grid }}
      role="row"
      tabIndex={0}
      onClick={() => (pick && onTick ? onTick(p.id) : onOpen(p.id))}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter') pick && onTick ? onTick(p.id) : onOpen(p.id);
      }}
    >
      {pick ? (
        <span className="num muted ptable__tick">
          <input
            type="checkbox"
            className="ui-check"
            aria-label="Επιλογή"
            checked={!!ticked}
            onChange={() => onTick?.(p.id)}
            onClick={(e) => e.stopPropagation()}
          />
          {n}
        </span>
      ) : (
        <span className="num muted">{n}</span>
      )}
      <span data-tip={rankTxt(p)}>{rankTxt(p)}</span>
      <span data-tip={p.spec}>{p.spec}</span>
      <span data-tip={p.last + ' ' + p.first}>
        <b>{p.last}</b>
        {nm && <NoteDot m={nm} />}
        {ess ? <span className="esplit__mark">{ess}</span> : null}
        {eke && (
          <>
            {' '}
            <Badge tone={eke.now ? 'info' : undefined}>{eke.text}</Badge>
          </>
        )}
        {p.active && day && notYet(p, day) && (
          <>
            {' '}
            <Badge tone="warn">Έρχεται {dm(p.inOn as string)}</Badge>
          </>
        )}
      </span>
      <span data-tip={p.first}>{p.first}</span>
      {!narrow && <span>{p.father}</span>}
      {st && (
        <span>
          <Badge tone={TYPES[st.type as TypeKey].tone}>{stTxt(st, lists)}</Badge>
        </span>
      )}
      <span className="num" data-tip={p.asm}>
        {p.asm}
      </span>
      {!narrow && <span className="num">{p.phone}</span>}
      <span>{p.room ?? ''}</span>
      {unit && unitCells(p, withSub)}
      {!(unit && noPR) && (
        <>
          <span data-tip={longTip(p.post)}>{p.post || ''}</span>
          <span data-tip={longTip(p.role)}>{p.role || ''}</span>
        </>
      )}
      {own?.split('\n').map((v, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the columns keep their order
        <span key={i} data-tip={v || undefined}>
          {v}
        </span>
      ))}
      <span data-tip={si !== siShort(si) ? si : undefined}>{siShort(si)}</span>
      {!noDn && <span>{p.dn ? '✓' : ''}</span>}
    </div>
  );
});

/** Props of {@link PersonCard}. */
export interface PersonCardProps {
  p: Person;
  style: CSSProperties;
  st: Status | undefined;
  lists: UserLists | undefined;
  onOpen: (id: number) => void;
  /** Unit mode and the day of the list, for the «Σε ΕΚΕ» badge. */
  unit?: boolean;
  day?: ISODate;
  /** The room settings (own room names, PR 2.29); a prop, so a command does not draw every card again. */
  rooms?: Settings['rooms'];
  /** The series mark of a guest (PD.2b; two series only), as on the desktop row; '' or missing = none. */
  ess?: string;
  /** «Εξοδούχοι» closed: the card says nothing about ΔΝ. */
  noDn?: boolean;
}

/** The phone version of a row: name and one line of details. */
export const PersonCard = memo(function PersonCard({ p, style, st, lists, onOpen, unit, day, rooms, ess, noDn }: PersonCardProps) {
  const eke = unit && day ? ekeBadge(p, day) : null;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: frozen DOM, the card is a plain div as before
    // biome-ignore lint/a11y/useKeyWithClickEvents: frozen DOM, no key handler on the phone card as before
    <div className="pcard" style={style} onClick={() => onOpen(p.id)}>
      <div>
        <b>
          <RkName p={p} fn={plainName} keep={true} />
        </b>
        <small>{cardLine(p, lists, { rooms }, noDn)}</small>
      </div>
      {st && <Badge tone={TYPES[st.type as TypeKey].tone}>{stTxt(st, lists)}</Badge>}
      {ess ? <span className="esplit__mark">{ess}</span> : null}
      {eke && <Badge tone={eke.now ? 'info' : undefined}>{eke.text}</Badge>}
      {p.active && day && notYet(p, day) && <Badge tone="warn">Έρχεται {dm(p.inOn as string)}</Badge>}
    </div>
  );
});
