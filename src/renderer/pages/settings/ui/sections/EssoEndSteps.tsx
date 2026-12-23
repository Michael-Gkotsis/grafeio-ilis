// The three steps of «Τέλος ΕΣΣΟ…» (PD.2d, mockup A28): who stays, the day and hour, the check.
// Purpose: `StayPart` (tick list of the series' men with a search), `WhenPart` (day, hour, weapons, the numbers) and `CheckPart`
//   (the lines with «Άλλαξε», the tick box).
// Does NOT: hold state (model/useEssoEnd.ts) or decide a word (model/essoEnd.ts).
// Owner layer: renderer/pages/settings. Covering test: test/pd2d-screen.test.ts.
import { addDays } from '../../../../../core/lib/dates';
import { Alert, Button, DateField, TimeField, type ValueEvent } from '../../../../shared/ui';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { fnShown } from '../../../../shared/lib/functions';
import { joinWords } from '../../../../shared/lib/joinWords';
import { roomTick, stayRooms, toggleMan, toggleRoom } from '../../model/essoStay';
import { archiveLine, NO_ARCHIVE_LINE } from '../../../../../core/esso/guestArchive';
import { endAckText } from '../../model/essoEnd';
import type { EssoEndModel } from '../../model/useEssoEnd';

/** Step 1: who of the series stays in the organic strength. Nobody is ticked at the start. */
export function StayPart({ m }: { m: EssoEndModel }) {
  const { d, set, state, men } = m;
  const rooms = stayRooms(men, d.query, state.settings);
  const weapons = fnShown(state.settings, 'weapons');
  const duty = fnShown(state.settings, 'guard', 'p');
  const kept = joinWords(['θάλαμο', weapons && 'όπλο', duty && 'υπηρεσίες'], 'και');
  return (
    <>
      <div className="field">
        <label className="field__label" htmlFor="ee-q" {...tipProps('centre.endStay')}>
          Ποιοι μένουν στην οργανική;
        </label>
        <input
          id="ee-q"
          className="ui-input"
          placeholder="Αναζήτηση (όνομα, ΑΣΜ, θάλαμος)"
          value={d.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        <span className="field__help">
          Όσους τσεκάρεις μένουν στην οργανική δύναμη με {kept}. Οι υπόλοιποι βγαίνουν εκτός δύναμης.
        </span>
      </div>
      <ul className="essostay__list essoend__list">
        {rooms.map((r) => (
          <li key={String(r.room)}>
            <label className="essostay__row essostay__room">
              <input
                type="checkbox"
                className="ui-check"
                aria-label={'Όλος ο θάλαμος ' + r.label}
                checked={roomTick(r, d.stay) === 'all'}
                ref={(el) => {
                  if (el) el.indeterminate = roomTick(r, d.stay) === 'some';
                }}
                onChange={() => set({ stay: toggleRoom(d.stay, r) })}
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
                      checked={d.stay.has(p.id)}
                      onChange={() => set({ stay: toggleMan(d.stay, p.id) })}
                    />
                    <span>
                      {p.rank} {p.last} {p.first}
                    </span>
                    <span className="essostay__what">{d.stay.has(p.id) ? 'μένει' : 'φεύγει'}</span>
                  </label>
                </li>
              ))}
            </ul>
          </li>
        ))}
        {!rooms.length && <li className="muted">Δεν βρέθηκε κανείς.</li>}
      </ul>
    </>
  );
}

/** Step 2: the day and hour the men leave, what it touches, and the weapons switch. */
export function WhenPart({ m }: { m: EssoEndModel }) {
  const { d, set, today, impact, lines, state } = m;
  const due = d.on <= today;
  return (
    <>
      <div className="leavewin__when">
        <div className="field">
          <label className="field__label" htmlFor="ee-on" {...tipProps('centre.endDay')}>
            Μέρα
          </label>
          <DateField
            id="ee-on"
            className="ui-input"
            max={addDays(today, 366)}
            value={d.on}
            onChange={(e: ValueEvent) => e.target.value && set({ on: e.target.value })}
          />
        </div>
        <TimeField
          id="ee-at"
          label="Ώρα"
          tip="centre.endAt"
          value={d.at}
          onChange={(v: string) => set({ at: v })}
          now={true}
        />
      </div>
      <ul className="leavewin__list">
        {lines
          .filter((l) => l.key === 'seats' || l.key === 'exits')
          .map((l) => (
            <li key={l.key} className="leavewin__row">
              <span>{l.label}</span>
              <b>{l.value}</b>
            </li>
          ))}
      </ul>
      {impact.heldCount > 0 && due && fnShown(state.settings, 'weapons') && (
        <label className="kv__check">
          <input
            type="checkbox"
            className="ui-check"
            checked={d.unassign}
            onChange={(e) => set({ unassign: e.target.checked })}
          />
          <span>Ξεχρέωσέ τα ({impact.heldCount})</span>
        </label>
      )}
      {fnShown(state.settings, 'guard', 'p') && (
        <div className="note">Η ΕΣΣΟ βγάζει από τις θέσεις μόνο όσους φεύγουν. Όσοι μένουν δεν αλλάζουν.</div>
      )}
    </>
  );
}

/** The row «Αρχείο» of the check: where the data of the series go, «Άλλαξε» for the folder, and «Χωρίς αρχείο». */
function ArchiveRow({ m }: { m: EssoEndModel }) {
  const { arch, setArch, pickRoot, today } = m;
  const g = m.g;
  return (
    <ul className="essoend__lines">
      <li className="essoend__line">
        <b className="essoend__label">Αρχείο</b>
        <span className="essoend__value">{arch.on ? archiveLine(arch.root || '…', g, today) : NO_ARCHIVE_LINE}</span>
        {arch.on && (
          <Button variant="link" onClick={pickRoot}>
            Άλλαξε
          </Button>
        )}
        <Button variant="link" onClick={() => setArch((a) => ({ ...a, on: !a.on }))}>
          {arch.on ? 'Χωρίς αρχείο' : 'Με αρχείο'}
        </Button>
      </li>
    </ul>
  );
}

/** Step 3: every line with «Άλλαξε» to its step, then the tick box. */
export function CheckPart({ m, go }: { m: EssoEndModel; go: (step: 1 | 2) => void }) {
  const { d, set, lines, leaving } = m;
  return (
    <>
      <ul className="essoend__lines">
        {lines.map((l) => (
          <li key={l.key} className="essoend__line">
            <b className="essoend__label">{l.label}</b>
            <span className="essoend__value">{l.value}</span>
            {l.step > 0 && (
              <Button variant="link" onClick={() => go(l.step as 1 | 2)}>
                Άλλαξε
              </Button>
            )}
          </li>
        ))}
      </ul>
      <ArchiveRow m={m} />
      {m.err && <Alert tone="bad">{m.err}</Alert>}
      <label className="kv__check essoend__ack">
        <input type="checkbox" className="ui-check" checked={d.ack} onChange={(e) => set({ ack: e.target.checked })} />
        <span>{endAckText(leaving.length, d.on)}</span>
      </label>
    </>
  );
}
