// Card «Παραμεθόριος και θητεία» (Ρυθμίσεις › Μονάδα και έντυπα): the border switch with its day, and the days that stop the service clock.
//
// Purpose: `BorderCard` (G1 + G2 part 2, mockup 3). Each press runs ONE `setSettings` (`border` or `notService`), one undo.
// Does NOT: count ΤΑΠ or the discharge (core/leaves) or hold the words (model/borderView.ts).
// Owner layer: renderer/pages/settings. Why: SettingsCard.tsx is near its size limit.
// Covering test: test/leave-rules-ui.test.ts.
import { Card, DateField, Segmented, Switch } from '../../../../shared/ui';
import { useStore, Writable } from '../../../../shared/model';
import { tipProps } from '../../../../shared/lib/fieldTips';
import {
  borderCmd,
  borderHelp,
  isNotService,
  notServiceCmd,
  NOT_SERVICE_CHOICES,
  tapRemindCmd,
} from '../../model/borderView';

const YES_NO = [
  { value: 'yes' as const, label: 'Ναι' },
  { value: 'no' as const, label: 'Όχι' },
];

/** The card. */
export function BorderCard() {
  const { state, run, today } = useStore();
  const s = state.settings;
  const from = s.border?.from || today;
  return (
    <Card title="Παραμεθόριος και θητεία">
      <div className="stack" id="st-border">
        <Writable>
          <div className="field">
            <span className="field__label" {...tipProps('unit.border')}>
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
                  <label className="field__label" htmlFor="bd-from" {...tipProps('unit.borderFrom')}>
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
            {s.border && <span className="field__help">{borderHelp(s)}</span>}
            {s.border && (
              <Switch
                checked={s.tapRemind !== false}
                onChange={(on) => run(tapRemindCmd(on), false)}
                label="Υπενθύμιση ΤΑΠ"
              >
                Υπενθύμιση ΤΑΠ
              </Switch>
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
        </Writable>
      </div>
    </Card>
  );
}
