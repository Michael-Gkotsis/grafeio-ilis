// One person of the duty totals, and his dates when the name is pressed.
//
// Purpose: `TotalsRow`.
// Does NOT: count anything.
// Owner layer: renderer/widgets/duty-totals. Why: the row is the part that repeats, so it is its own component.
// Covering test: test/duty-totals-screens.test.ts.
import { OfficeTag } from '../../../entities/person';
import { Fragment, memo } from 'react';
import { dm, weekday, type ISODate } from '../../../../shared/dates';
import type { Split, TallyRow } from '../../../../core/cadre/dutyTally';
import { cellText, DOW_SHORT, monthName, type TotalsCol } from '../model/totalsView';

/** The dates of one person in the period, month by month, with the duties written by hand. */
function PersonDays({ r, holiday }: { r: TallyRow; holiday: (d: ISODate) => string }) {
  const months = [...new Set([...r.days.map((x) => x.d.slice(0, 7)), ...r.hand.map((h) => h.ym)])].sort();
  if (!months.length) return <>Δεν έχει υπηρεσίες σε αυτό το διάστημα.</>;
  return (
    <>
      {months.map((m) => {
        const hand = r.hand.find((h) => h.ym === m);
        return (
          <div key={m} className="dtot__month">
            <b>{monthName(m)}</b>
            <div className="dtot__dl">
              {r.days
                .filter((x) => x.d.startsWith(m))
                .map((x) => (
                  <span key={x.d} className={x.off ? 'dtot__mh' : ''} data-tip={x.off ? holiday(x.d) : undefined}>
                    {DOW_SHORT[weekday(x.d)]} {dm(x.d)} {x.codes.join('/')}
                  </span>
                ))}
              {hand && <span>με το χέρι: {hand.total}</span>}
            </div>
          </div>
        );
      })}
    </>
  );
}

export interface TotalsRowProps {
  r: TallyRow;
  cols: TotalsCol[];
  by: Split;
  open: boolean;
  holiday: (d: ISODate) => string;
  onOpen: (key: string) => void;
}

function Row({ r, cols, by, open, holiday, onOpen }: TotalsRowProps) {
  const ends = by === 's';
  return (
    <Fragment>
      <tr className={r.total ? '' : 'dtot__zero'}>
        <th scope="row" className="dtot__c dtot__name">
          <button
            type="button"
            className="dtot__who"
            aria-expanded={open}
            data-tip={r.rank + ' ' + r.name}
            onClick={() => onOpen(r.key)}
          >
            <b>{r.rank}</b> {r.name}
            <OfficeTag sub={r.sub} />
          </button>
        </th>
        <td className="dtot__c dtot__l dtot__l0">{r.total}</td>
        <td className="dtot__c dtot__l dtot__l1">{r.week || '·'}</td>
        <td className="dtot__c dtot__l dtot__l2">{r.hol || '·'}</td>
        {cols.map((c) => {
          const hol = r.cells[c.id]?.hol || 0;
          return (
            <td key={c.id} className={'dtot__c' + (c.off ? ' dtot__we' : '')}>
              {cellText(r, c.id, by)}
              {(by === 'w' || by === 'm') && hol > 0 && <span className="dtot__mh"> ({hol})</span>}
            </td>
          );
        })}
        {ends && <td className="dtot__c">{r.last ? dm(r.last) : '—'}</td>}
        {ends && <td className="dtot__c">{r.next ? dm(r.next) : '—'}</td>}
      </tr>
      {open && (
        <tr>
          <td colSpan={cols.length + (ends ? 6 : 4)} className="dtot__c dtot__days">
            <PersonDays r={r} holiday={holiday} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export const TotalsRow = memo(Row);
