// Card «Παραμεθόριος και θητεία» (Ρυθμίσεις › Μονάδα και έντυπα): the border switch with its day, and the days that stop the service clock.
//
// Purpose: `BorderCard` (G1 + G2 part 2, mockup 3). Each press runs ONE `setSettings` (`border` or `notService`), one undo.
// Does NOT: count ΤΑΠ or the discharge (core/leaves) or hold the words (model/borderView.ts).
// Owner layer: renderer/pages/settings. Why: SettingsCard.tsx is near its size limit.
// Covering test: test/leave-rules-ui.test.ts.
import { useState } from 'react';
import { JAIL_FREE, newServe } from '../../../../../core/leaves/service';
import { ServeSelect } from '../../../../entities/person';
import { Button, Card, DateField, Segmented, Switch } from '../../../../shared/ui';
import { FekLink, useStore, Writable } from '../../../../shared/model';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { fnShown, sideShown } from '../../../../shared/lib/functions';
import {
  borderCmd,
  borderHelp,
  eightMonths,
  eightNote,
  jailCmd,
  jailText,
  jailFek,
  newServeFek,
  newServeCmd,
  isNotService,
  notServiceCmd,
  NOT_SERVICE_CHOICES,
  tapRemindCmd,
} from '../../model/borderView';
import { ServeFixDialog } from './ServeFixDialog';

const YES_NO = [
  { value: 'yes' as const, label: 'Ναι' },
  { value: 'no' as const, label: 'Όχι' },
];

/** «Άλλαξε από το ΦΕΚ: …» with the button that goes back to it. */
function FekBack({ text, onBack }: { text: string | null; onBack: () => void }) {
  if (!text) return null;
  return (
    <span className="field__help">
      {text}{' '}
      <Button size="sm" variant="link" onClick={onBack}>
        Όπως το ΦΕΚ
      </Button>
    </span>
  );
}

/** The card. */
export function BorderCard() {
  const { state, run, today } = useStore();
  const s = state.settings;
  const from = s.border?.from || today;
  const [fix, setFix] = useState(false);
  const eight = eightMonths(state.people).length;
  if (!sideShown(s, 'p')) return null;
  const taps = fnShown(s, 'records.leave', 'p');
  return (
    <Card title="Παραμεθόριος και θητεία">
      <div className="stack" id="st-border">
        <Writable>
          <div className="field">
            <span className="field__label" {...tipProps('unit.border', s)}>
              Παραμεθόριος
            </span>
            <div className="field-row">
              <Segmented
                value={s.border ? 'yes' : 'no'}
                onChange={(v) => run(borderCmd(v === 'yes', from), false)}
                items={YES_NO}
              />
              {s.border && (
                <>
                  <label className="field__label" htmlFor="bd-from" {...tipProps('unit.borderFrom', s)}>
                    από
                  </label>
                  <DateField
                    id="bd-from"
                    value={s.border.from}
                    onChange={(e) => e.target.value && run(borderCmd(true, e.target.value), false)}
                  />
                </>
              )}
            </div>
            {s.border && taps && borderHelp(s) && <span className="field__help">{borderHelp(s)}</span>}
            {s.border && taps && (
              <div className="field-row">
                <Switch
                  checked={s.tapRemind !== false}
                  onChange={(on) => run(tapRemindCmd(on), false)}
                  label="Υπενθύμιση ΤΑΠ"
                >
                  Υπενθύμιση ΤΑΠ
                </Switch>
                <FekLink id="leaveTap" />
              </div>
            )}
          </div>
          <div className="field">
            <div className="field-row">
              <label className="field__label" htmlFor="bd-serve" {...tipProps('unit.newServe')}>
                Θητεία νέων στρατιωτών
              </label>
              <FekLink id="serve" />
            </div>
            <ServeSelect id="bd-serve" value={newServe(s)} onChange={(m) => run(newServeCmd(s, m), false)} />
            <FekBack
              text={newServeFek(s)}
              onBack={() => run(newServeCmd(s, newServe({ border: s.border })), false)}
            />
            {eight > 0 && (
              <span className="field__help">
                {eightNote(eight)}{' '}
                <Button size="sm" variant="link" onClick={() => setFix(true)}>
                  Δες τους…
                </Button>
              </span>
            )}
          </div>
          <div className="field">
            <span className="field__label" {...tipProps('unit.notService')}>
              Μέρες που δεν μετρούν ως θητεία
            </span>
            <div className="field-row">
              {NOT_SERVICE_CHOICES.map((c) => (
                <Switch
                  key={c.type}
                  checked={isNotService(s, c.type)}
                  onChange={(on) => run(notServiceCmd(s, c.type, on), false)}
                  label={'Δεν μετρά ως θητεία: ' + c.label}
                >
                  {c.label}
                </Switch>
              ))}
            </div>
          </div>
          {fnShown(s, 'records.pun', 'p') && (
            <div className="field">
              <div className="field-row">
                <label className="field__label" htmlFor="bd-jail" {...tipProps('unit.jailFree')}>
                  Μέρες φυλάκισης που μετρούν ως θητεία
                </label>
                <FekLink id="jail" />
              </div>
              <input
                id="bd-jail"
                className="ui-input"
                type="number"
                min="0"
                placeholder="όλες"
                key={jailText(s)}
                defaultValue={jailText(s)}
                onBlur={(e) => {
                  const cmd = jailCmd(s, e.target.value);
                  if (cmd) void run(cmd, false);
                }}
              />
              <FekBack
                text={jailFek(s)}
                onBack={() => {
                  const cmd = jailCmd(s, String(JAIL_FREE));
                  if (cmd) void run(cmd, false);
                }}
              />
            </div>
          )}
        </Writable>
      </div>
      {fix && <ServeFixDialog onClose={() => setFix(false)} />}
    </Card>
  );
}
