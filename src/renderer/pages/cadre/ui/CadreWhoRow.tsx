// One member row of Στελέχη › Υπηρεσίες στελεχών › «Ποιος κάνει τι» (PA.5, mockup B12).
// Purpose: `WhoRow` draws the name, the switch «Καμία», the measures, one cell for each service, the limit and the 7 day chips.
// Does NOT: run a command (the caller passes the actions) or know a rule (model/cadreWho.ts, core/cadre/whoCadre.ts).
// Owner layer: renderer/pages/cadre. Why: keeps `CadreWhoView` short. A read-only office gets plain text, no writing control.
// Covering test: test/pa5-who-screen.test.ts.
import { OfficeTag } from '../../../entities/person';
import { DOW_INI, DOW_ORDER } from '../../../../core/cadre/dutyEligible';
import type { CadreService } from '../../../../core/model/cadreRecord';
import { rankTxt } from '../../../../core/people/ranks';
import { Switch } from '../../../shared/ui';
import { cellTip, cellWord, flipTo, type WhoMember } from '../model/cadreWho';

/** Props of `WhoRow`. `canWrite` is false in a read-only office. */
export interface WhoRowProps {
  m: WhoMember;
  services: CadreService[];
  canWrite: boolean;
  onFlip: (svc: string, i: number) => void;
  onNone: (on: boolean) => void;
  onDay: (day: number) => void;
  onMeasure: (mid: string) => void;
}

/** A row of the table. */
export function WhoRow({ m, services, canWrite, onFlip, onNone, onDay, onMeasure }: WhoRowProps) {
  return (
    <tr className="cwho__row">
      {/* a long name is cut with «…»: the tip gives it whole */}
      <th scope="row" className="cwho__c cwho__name" data-tip={rankTxt(m.c) + ' ' + m.c.last + ' ' + (m.c.first || '')}>
        {rankTxt(m.c)} {m.c.last}
        {m.c.first ? ' ' + m.c.first.slice(0, 1) + '.' : ''}
        <OfficeTag sub={m.c.sub} />
      </th>
      <td className="cwho__c cwho__none">
        <Switch
          checked={m.none}
          disabled={!canWrite}
          label={'Καμία υπηρεσία: ' + m.c.last}
          tip="Καμία υπηρεσία σήμερα (ελαφράς υπηρεσίας)"
          onChange={onNone}
        />
      </td>
      <td className="cwho__c cwho__meas">
        {m.chips.map((x) => (
          <button key={x.mid} type="button" className="cwho__chip" onClick={() => onMeasure(x.mid)}>
            {x.text}
          </button>
        ))}
      </td>
      {services.map((v, i) => {
        const cell = m.cells[i];
        const flips = canWrite && flipTo(cell) !== null;
        const tip = cellTip(cell, canWrite);
        const cls = 'cwho__cell cwho__cell--' + cell.kind;
        return (
          <td key={v.id} className="cwho__c cwho__svc">
            {flips || cell.kind === 'measure' ? (
              <button
                type="button"
                className={cls}
                data-tip={tip}
                onClick={() => (cell.kind === 'measure' ? onMeasure(cell.mid) : onFlip(v.id, i))}
              >
                {cellWord(cell)}
              </button>
            ) : (
              <span className={cls} data-tip={tip}>
                {cellWord(cell)}
              </span>
            )}
          </td>
        );
      })}
      <td className="cwho__c cwho__lim">
        <b>{m.limit}</b>
        {m.ownLimit && <small className="cwho__own"> δικό</small>}
      </td>
      <td className="cwho__c">
        {/* a flex box inside the cell: a cell that is itself flex leaves the table layout (its borders break) */}
        <div className="cwho__days">
          {DOW_ORDER.map((d) => {
            const off = m.days.includes(d);
            const cls = 'cwho__day' + (off ? ' is-off' : '');
            const tip = off ? 'Δεν θέλει αυτή τη μέρα' : undefined;
            return canWrite ? (
              <button key={d} type="button" className={cls} aria-pressed={off} data-tip={tip} onClick={() => onDay(d)}>
                {DOW_INI[d]}
              </button>
            ) : (
              <span key={d} className={cls} data-tip={tip}>
                {DOW_INI[d]}
              </span>
            );
          })}
        </div>
      </td>
    </tr>
  );
}
