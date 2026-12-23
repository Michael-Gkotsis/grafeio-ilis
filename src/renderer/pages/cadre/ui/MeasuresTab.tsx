// Στελέχη › «Ευεργετικά Μέτρα» (PA.4, Michael 15/12, B13 and B14): an own, extendable list of measures for the cadre.
// Purpose: `MeasuresTab` puts the list (left), the open measure with its members (right) and the two windows together.
// Does NOT: hold state (model/useMeasures.ts), the words (model/measuresView.ts) or a rule (core/cadre/measures.ts).
// Owner layer: renderer/pages/cadre. Why: the four built-in measures are the fields of each member's «Στοιχεία υπηρεσιών»,
//   shown here as the first four items, then the ready ones of the ΦΕΚ; the own ones are new optional data. Every writing button is inside `<Writable>`.
// Covering test: test/pa4-measures-screen.test.ts.
import { useMeasures } from '../model/useMeasures';
import { MeasureDetail } from './MeasureDetail';
import { MeasureDialog } from './MeasureDialog';
import { MeasureList } from './MeasureList';
import { MemberMeasureDialog } from './MemberMeasureDialog';

/** The tab. */
export function MeasuresTab() {
  const m = useMeasures();
  const { open, ask, setAsk } = m;
  const member = ask?.t === 'member' ? open.members.find((x) => x.cid === ask.cid) : undefined;
  const person = member ? m.people.get(member.cid) : undefined;
  return (
    <div className="meas">
      <MeasureList
        items={m.items}
        openId={open.id}
        hiddenCount={m.hiddenCount}
        showHidden={m.showHidden}
        onShowHidden={m.setShowHidden}
        onPick={m.select}
        onNew={() => setAsk({ t: 'measure' })}
      />
      <MeasureDetail
        item={open}
        today={m.today}
        people={m.people}
        names={m.names}
        kindWarn={m.kindWarn}
        showEnded={m.showEnded}
        canAdd={m.free(open).length > 0}
        onShowEnded={m.setShowEnded}
        onChange={() => setAsk({ t: 'measure', id: open.id })}
        onHide={() => open.measure && m.saveMeasure({ ...open.measure, hidden: open.hidden ? undefined : true })}
        onFek={() => m.toFek(open.id)}
        onAdd={() => setAsk({ t: 'member' })}
        onEdit={(cid) => setAsk({ t: 'member', cid })}
        onTake={(cid) => m.setMember({ cid, on: false })}
      />
      {ask?.t === 'measure' && (
        <MeasureDialog
          measure={ask.id ? open.measure : undefined}
          svcs={m.svcs}
          names={m.names}
          onSave={m.saveMeasure}
          onClose={() => setAsk(null)}
        />
      )}
      {ask?.t === 'member' && (
        <MemberMeasureDialog
          item={open}
          member={member}
          today={m.today}
          choices={person ? [person] : m.free(open)}
          partners={[...m.people.values()].filter((c) => c.active)}
          svcs={m.svcs}
          onSave={m.setMember}
          onClose={() => setAsk(null)}
        />
      )}
    </div>
  );
}
