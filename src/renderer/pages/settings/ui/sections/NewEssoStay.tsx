// Step 2 of «Νέα ΕΣΣΟ…»: «Ποιοι μένουν;» (PR 2.2, P-245).
// Purpose: `StayStep` lists the soldiers by room with «Όλος ο θάλαμος» and a search; the men ticked keep everything they
//   have (the window says so), the others go. Under the list it says how many go and how many seats empty from today.
// Does NOT: hold state (model/useNewEsso.ts), decide the ticks (model/essoStay.ts) or start the series.
// Owner layer: renderer/pages/settings. Why: 61 of 181 men of a centre stay; before this they all left (P-245).
// Covering test: test/pr22-esso-stay.test.ts (rules), test/screens-dialogs-shell.test.ts.
import type { ChangeEvent } from 'react';
import { leavePlan, leaveText } from '../../../../../core/esso/stayPlan';
import { noDutySet } from '../../../../../core/duty/whoDoes';
import { fnShown } from '../../../../shared/lib/functions';
import { Alert } from '../../../../shared/ui';
import { roomTick, stayRooms, stayTitle, toggleMan, toggleRoom } from '../../model/essoStay';
import type { WizardModel } from './NewEssoSteps';

/** The step «Ποιοι μένουν;». */
export function StayStep({ m }: { m: WizardModel }) {
  const { state, today, stay, setStay, query, setQuery } = m;
  const rooms = stayRooms(state.people, query, state.settings);
  const st = state.settings;
  const guard = fnShown(st, 'guard', 'p');
  const weapons = fnShown(st, 'weapons');
  const outs = fnShown(st, 'outs');
  const records = fnShown(st, 'records', 'p');
  const what = [
    'ΑΣΜ',
    'θάλαμο',
    guard && 'Σ.Ι.',
    guard && '«Ποιος κάνει τι»',
    weapons && 'όπλα',
    fnShown(st, 'notes') && 'σημειώσεις',
    records && 'καταστάσεις',
    guard && outs && 'θέσεις και εξόδους από σήμερα',
    guard && !outs && 'θέσεις από σήμερα',
    !guard && outs && 'εξόδους από σήμερα',
  ].filter(Boolean);
  const month = guard ? ', και τις υπηρεσίες του μήνα' : '';
  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor="ne-stay-q">
          Ποιοι μένουν;
        </label>
        <input
          id="ne-stay-q"
          className="ui-input"
          placeholder="Αναζήτηση (όνομα, ΑΣΜ, θάλαμος)"
          value={query}
          onChange={(ev: ChangeEvent<HTMLInputElement>) => setQuery(ev.target.value)}
        />
        <span className="field__help">
          Όσους τσεκάρεις μένουν με ό,τι έχουν: {what.join(', ') + month}. Στην αρχή δεν είναι τσεκαρισμένος κανείς.
        </span>
      </div>
      <ul className="essostay__list">
        {rooms.map((r) => (
          <li key={String(r.room)}>
            <label className="essostay__row essostay__room">
              <input
                type="checkbox"
                className="ui-check"
                aria-label={'Όλος ο θάλαμος ' + r.label}
                checked={roomTick(r, stay) === 'all'}
                ref={(el) => {
                  if (el) el.indeterminate = roomTick(r, stay) === 'some';
                }}
                onChange={() => setStay(toggleRoom(stay, r))}
              />
              <span>
                {r.label} ({r.ids.length}) · Όλος ο θάλαμος
              </span>
            </label>
            <ul className="essostay__list">
              {r.shown.map((p) => (
                <li key={p.id}>
                  <label className="essostay__row">
                    <input
                      type="checkbox"
                      className="ui-check"
                      checked={stay.has(p.id)}
                      onChange={() => setStay(toggleMan(stay, p.id))}
                    />
                    <span>
                      {p.rank} {p.last} {p.first}
                    </span>
                    <span className="essostay__what">
                      {!stay.has(p.id)
                        ? 'φεύγει'
                        : [
                            weapons && p.weapon ? 'όπλο ' + p.weapon : '',
                            guard && noDutySet(state, p.id) ? 'Καμία υπηρεσία' : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </li>
        ))}
        {!rooms.length && <li className="muted">Δεν βρέθηκε κανείς.</li>}
      </ul>
      <Alert tone={stay.size ? 'info' : 'warn'}>
        <span>
          <b>{stayTitle(stay.size)}.</b> {leaveText(leavePlan(state, stay, today), guard)}
        </span>
      </Alert>
    </>
  );
}
