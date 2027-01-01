// The part «Βαριές υπηρεσίες» of the rules: the switch and the weight of each service.
// Purpose: `weightSection`, a plain function like the other groups of the tab «Κανόνες».
// Does NOT: hold state (model/useRulesDialog.ts) or check a value (model/weightDraft.ts).
// Owner layer: renderer/pages/guard. Why: mockup 09 of «15 improvements» (Michael 01/01/2027); the only screen where a
//   weight is typed. The table is off while the switch is off; the typed values stay.
// Covering test: test/duty-weight-screen.test.ts.
import { readWeight } from '../model/weightDraft';
import type { RulesModel } from '../model/useRulesDialog';

/** The group. */
export function weightSection(d: RulesModel) {
  const { r, set, weightList, typed, setTyped } = d;
  const on = !!r.weigh;
  return (
    <section className="rl-grp">
      <h3>Βαριές υπηρεσίες</h3>
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={on}
          onChange={(e) => set('weigh', e.target.checked ? true : undefined)}
        />
        <span>Η σειρά μετρά πόσο βαριά είναι κάθε υπηρεσία</span>
      </label>
      <table className="rl-weight">
        <thead>
          <tr>
            <th scope="col">Υπηρεσία</th>
            <th scope="col">Βάρος</th>
          </tr>
        </thead>
        <tbody>
          {weightList.map((w) => {
            const value = typed[w.id] ?? w.saved;
            return (
              <tr key={w.id}>
                <td>{w.name}</td>
                <td>
                  <input
                    className="ui-input rl-weight__in"
                    inputMode="decimal"
                    aria-label={'Βάρος: ' + w.name}
                    aria-invalid={on && readWeight(value) === null}
                    disabled={!on}
                    value={value}
                    onChange={(e) => setTyped({ ...typed, [w.id]: e.target.value })}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <span className="note">Το βάρος αλλάζει μόνο τη σειρά. Όποιος έκανε 9 υπηρεσίες δείχνει παντού 9.</span>
    </section>
  );
}
