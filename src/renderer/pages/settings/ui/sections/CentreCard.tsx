// Card «Λειτουργεί και ως Κέντρο» (Ρυθμίσεις › Μονάδα και έντυπα): the switch, the ΕΣΣΟ that comes, the shared services.
//
// Purpose: `CentreCard`, shown only in unit mode (PD.2a, Michael 15/12, mockup A26). Every press runs ONE command.
// Does NOT: show the strength split (PD.2b), change the ΗΚΑΛ (PD.2c) or end the ΕΣΣΟ (PD.2d), or hold state (model/useCentre.ts).
// Owner layer: renderer/pages/settings. Why: SettingsCard.tsx is near its size limit.
// Covering test: test/pd2a-card.test.ts.
import { isUnit } from '../../../../../core/model/mode';
import { Alert, Button, Card, Switch } from '../../../../shared/ui';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { fnShown, sideShown } from '../../../../shared/lib/functions';
import { apartHelp, apartTitle, CENTRE_HELP, CENTRE_TITLE, SHARE_TITLE, WHO_WORDS } from '../../model/centreView';
import { useCentre, type CentreModel } from '../../model/useCentre';
import { GuestBox } from './GuestBox';

/** The table of services: one `Switch` per service and who goes in. */
function SharedTable({ m }: { m: CentreModel }) {
  if (!m.rows.length) return null;
  return (
    <div className="centre__share">
      <h3 className="centre__h">{SHARE_TITLE}</h3>
      <table className="centre__table">
        <thead>
          <tr>
            <th className="centre__th">Υπηρεσία</th>
            <th className="centre__th">Μοιράζεται με την ΕΣΣΟ</th>
            <th className="centre__th">Ποιοι μπαίνουν</th>
          </tr>
        </thead>
        <tbody>
          {m.rows.map((r) => (
            <tr key={r.id}>
              <td className="centre__td">{r.name}</td>
              <td className="centre__td">
                <Switch
                  checked={r.shared}
                  onChange={(on) => m.share(r.id, on)}
                  label={'Μοιράζεται με την ΕΣΣΟ: ' + r.name}
                >
                  {r.shared ? 'Ναι' : 'Όχι'}
                </Switch>
              </td>
              <td className="centre__td">{WHO_WORDS[r.who]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <span className="field__help">
        Ο ίδιος διακόπτης είναι και στη φόρμα της κάθε υπηρεσίας (Υπηρεσίες › Ρύθμιση).
      </span>
    </div>
  );
}

/** The card, or nothing outside unit mode (the setting counts only there). */
export function CentreCard() {
  const m = useCentre();
  const st = m.state.settings;
  if (!isUnit(st) || !sideShown(st, 'p')) return null;
  return (
    <Card title={CENTRE_TITLE}>
      <div className="centre" id="st-centre">
        <Switch checked={m.on} onChange={m.setOn} label={CENTRE_TITLE}>
          {CENTRE_TITLE}
        </Switch>
        <span className="field__help" {...tipProps('centre.series')}>
          {CENTRE_HELP}
        </span>
        {m.on && (
          <>
            {m.guests.map((g, i) => (
              <GuestBox key={g.y + g.s} m={m} g={g} i={i} />
            ))}
            {m.guests.length < 2 && m.guests.length > 0 && (
              <div>
                <Button variant="outline" onClick={m.add}>
                  + Και δεύτερη ΕΣΣΟ
                </Button>
              </div>
            )}
            {!m.guests.length && (
              <Button variant="outline" onClick={m.add}>
                + ΕΣΣΟ που έρχεται
              </Button>
            )}
            {m.hasGuests && fnShown(st, 'hkai') && (
              <div className="centre__apart">
                <Switch checked={m.apart} onChange={m.setApart} label={apartTitle()}>
                  {apartTitle()}
                </Switch>
                <span className="field__help" {...tipProps('centre.apart')}>
                  {apartHelp()}
                </span>
              </div>
            )}
            {m.err && (
              <Alert tone="bad">
                <span>{m.err}</span>
              </Alert>
            )}
            {fnShown(st, 'guard') && <SharedTable m={m} />}
          </>
        )}
      </div>
    </Card>
  );
}
