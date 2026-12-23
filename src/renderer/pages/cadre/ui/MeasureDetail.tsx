// The open measure at the right of Στελέχη › «Ευεργετικά Μέτρα» (B13): the sentence, what it stops, the members.
// Purpose: `MeasureDetail` draws the title with «Άλλαξε…» / «Απόκρυψη» (own and ΦΕΚ measures), the sentence, the chips of
//   «Τι σταματά», the table of members (Στέλεχος / Από / Έως / Αιτία / «σε N μέρες»), «+ Βάλε στέλεχος» and «Έληξαν: n · Δες τα».
// Does NOT: hold state or write anything itself (the callbacks do) or hold a rule (model/measuresView.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12, B13). A read-only office gets no button that writes.
// Covering test: test/pa4-measures-screen.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { MeasureItem, MeasureMember } from '../../../../core/cadre/measureList';
import type { Cadre } from '../../../../core/model/cadreRecord';
import { rankTxt } from '../../../../core/people/ranks';
import { Button } from '../../../shared/ui';
import { FekLink, Writable } from '../../../shared/model';
import { itemChips, itemSentence, memberText, splitEnded, type SvcNames } from '../model/measuresView';

/** Props of `MeasureDetail`. */
export interface MeasureDetailProps {
  item: MeasureItem;
  today: ISODate;
  people: Map<string, Cadre>;
  names: SvcNames;
  kindWarn: number | null;
  showEnded: boolean;
  canAdd: boolean;
  onShowEnded: (on: boolean) => void;
  onChange: () => void;
  onHide: () => void;
  /** «Όπως το ΦΕΚ»: the unit's change of a ready measure goes. */
  onFek: () => void;
  onAdd: () => void;
  onEdit: (cid: string) => void;
  onTake: (cid: string) => void;
}

/** One row of the table of members. */
function MemberRow({
  m,
  p,
  partner,
  today,
  names,
  onEdit,
  onTake,
}: { m: MeasureMember; p?: Cadre; partner?: Cadre; today: ISODate; names: SvcNames } & Pick<MeasureDetailProps, 'onEdit' | 'onTake'>) {
  const t = memberText(m, today, names);
  return (
    <tr className={'meas__row meas__row--' + m.state}>
      <td className="meas__c">
        <b>{p ? rankTxt(p) + ' ' + p.last : m.cid}</b>
      </td>
      <td className="meas__c">
        {t.span}
        {t.left && <div className="meas__left">{t.left}</div>}
      </td>
      <td className="meas__c">
        {[t.why, partner ? 'με ' + rankTxt(partner) + ' ' + partner.last : ''].filter(Boolean).join(' · ')}
      </td>
      <td className="meas__c">
        {/* a flex box inside the cell: a cell that is itself flex leaves the table layout */}
        <div className="meas__acts">
          <Writable>
            <Button size="sm" variant="outline" onClick={() => onEdit(m.cid)}>
              Άλλαξε…
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onTake(m.cid)}>
              Βγάλ’ το
            </Button>
          </Writable>
        </div>
      </td>
    </tr>
  );
}

/** The open measure. */
export function MeasureDetail(p: MeasureDetailProps) {
  const { item, today, people, names, kindWarn, showEnded } = p;
  const { shown, ended } = splitEnded(item);
  const rows = showEnded ? [...shown, ...ended] : shown;
  return (
    <div className="meas__open">
      <div className="meas__head">
        <h3>{item.name}</h3>
        {item.ready && <FekLink id={'measure' + item.id[2].toUpperCase() + item.id.slice(3)} />}
        {!item.basic && (
          <Writable>
            {item.changed && (
              <Button size="sm" variant="ghost" onClick={p.onFek}>
                Όπως το ΦΕΚ
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={p.onChange}>
              Άλλαξε…
            </Button>
            <Button size="sm" variant="ghost" onClick={p.onHide}>
              {item.hidden ? 'Εμφάνιση' : 'Απόκρυψη'}
            </Button>
          </Writable>
        )}
      </div>
      <p className="meas__sentence">{itemSentence(item, names, kindWarn)}</p>
      <div className="meas__stops">
        <span className="meas__stops-label">Τι σταματά:</span>
        {itemChips(item, names).map((c) => (
          <span key={c} className="meas__chip">
            {c}
          </span>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="note">Κανένα στέλεχος δεν έχει αυτό το μέτρο.</p>
      ) : (
        <table className="meas__tbl">
          <thead>
            <tr>
              <th className="meas__c meas__h">Στέλεχος</th>
              <th className="meas__c meas__h">Από – Έως</th>
              <th className="meas__c meas__h">Αιτία</th>
              <th className="meas__c meas__h" />
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <MemberRow
                key={m.cid}
                m={m}
                p={people.get(m.cid)}
                partner={m.with ? people.get(m.with) : undefined}
                today={today}
                names={names}
                onEdit={p.onEdit}
                onTake={p.onTake}
              />
            ))}
          </tbody>
        </table>
      )}
      <div className="meas__foot">
        <Writable>
          <Button variant="outline" disabled={!p.canAdd} why="Όλα τα στελέχη το έχουν ήδη" onClick={p.onAdd}>
            + Βάλε στέλεχος
          </Button>
        </Writable>
        {ended.length > 0 && (
          <button
            type="button"
            className="ui-btn ui-btn--link"
            aria-pressed={showEnded}
            onClick={() => p.onShowEnded(!showEnded)}
          >
            Έληξαν: {ended.length} · {showEnded ? 'Κρύψε τα' : 'Δες τα'}
          </button>
        )}
      </div>
    </div>
  );
}
