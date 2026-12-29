// The box «ΕΣΣΟ που έρχεται» of the card «Λειτουργεί και ως Κέντρο»: the series, its days and «Φέρε κι άλλους…».
//
// Purpose: `GuestBox` draws one guest series (PD.2a); the file pick asks a second press before any man goes in.
// Does NOT: save anything itself (the model runs the commands) or import: the model calls `applyRoster` with the series.
// Owner layer: renderer/pages/settings. Why: CentreCard.tsx stays small.
// Covering tests: test/pd2a-card.test.ts, test/hybrid-organic.test.ts.
import { useState } from 'react';
import type { GuestEsso } from '../../../../../core/model/documents';
import { Alert, Button, DateField, Select, type ValueEvent } from '../../../../shared/ui';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { guestCount, guestKey, guestLine, OWN_BUTTON, ownLine, pickLine, seriesOptions } from '../../model/centreView';
import { endedLine } from '../../model/essoEnd';
import type { CentreModel } from '../../model/useCentre';
import { EssoEndWizard } from './EssoEndWizard';
import { OrganicDialog } from './OrganicDialog';

/** One guest series: select, «Από» / «Έως», the count line, the buttons. */
export function GuestBox({ m, g, i }: { m: CentreModel; g: GuestEsso; i: number }) {
  const key = guestKey(g);
  const mine = m.pick?.box === key ? m.pick.pv : null;
  const id = 'st-centre-' + i;
  const [ending, setEnding] = useState(false);
  const [picking, setPicking] = useState(false);
  const here = guestCount(m.state, g);
  const ended = endedLine(g);
  const own = ownLine(m.state.people, g);
  return (
    <div className="centre__box">
      <div className="centre__boxhead">
        <b>ΕΣΣΟ που έρχεται</b>
        <Button variant="link" onClick={() => m.remove(i)}>
          Βγάλ' την
        </Button>
      </div>
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor={id + '-s'} {...tipProps('centre.series')}>
            ΕΣΣΟ
          </label>
          <Select
            id={id + '-s'}
            className="ui-input"
            value={key}
            onChange={(e: ValueEvent) => m.setSeries(i, e.target.value)}
          >
            {seriesOptions(m.state, m.today, g).map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={id + '-f'} {...tipProps('centre.from')}>
            Από
          </label>
          <DateField
            id={id + '-f'}
            value={g.from}
            onChange={(e) => e.target.value && e.target.value !== g.from && m.change(i, { from: e.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={id + '-t'} {...tipProps('centre.to')}>
            Έως
          </label>
          <DateField
            id={id + '-t'}
            value={g.to ?? ''}
            min={g.from}
            clearable
            onChange={(e) => m.setTo(i, e.target.value)}
          />
        </div>
      </div>
      <span className="field__help">{guestLine(here, g)}</span>
      {own && <span className="field__help">{own}</span>}
      {ended && <span className="field__help">{ended}</span>}
      {mine ? (
        <Alert tone="info">
          <span>{pickLine(mine.added, mine.updated)}</span>
          <Button disabled={m.busy || !mine.added} why="Δεν υπάρχουν νέοι στρατιώτες στο αρχείο" onClick={m.bring}>
            Φέρ' τους
          </Button>
          <Button variant="outline" onClick={m.cancel}>
            Άκυρο
          </Button>
        </Alert>
      ) : (
        <div>
          <Button variant="outline" onClick={() => m.choose(i)}>
            Φέρε κι άλλους…
          </Button>{' '}
          {(here > 0 || own) && !g.stay && (
            <>
              <Button variant="outline" onClick={() => setPicking(true)}>
                {OWN_BUTTON}
              </Button>{' '}
            </>
          )}
          {here > 0 && !g.stay && (
            <Button variant="outline" onClick={() => setEnding(true)}>
              Τέλος ΕΣΣΟ…
            </Button>
          )}
        </div>
      )}
      {picking && (
        <OrganicDialog state={m.state} g={g} onClose={() => setPicking(false)} onSave={(ids) => m.setOwn(i, ids)} />
      )}
      {ending && <EssoEndWizard g={g} onClose={() => setEnding(false)} />}
    </div>
  );
}
