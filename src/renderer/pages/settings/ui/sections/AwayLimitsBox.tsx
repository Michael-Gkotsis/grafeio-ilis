// The group «Όρια του νόμου» of the card «Παραμεθόριος και θητεία»: one number box for each limit.
// Purpose: `AwayLimitsBox` (ΦΕΚ proposals 12 and 13). Each change runs ONE `setSettings`, one undo.
// Does NOT: warn about anybody or hold the words (model/awayLimitsView.ts).
// Owner layer: renderer/pages/settings. Why: BorderCard.tsx is near its size limit.
// Covering test: test/away-limits-ui.test.ts.
import { AWAY_LAW } from '../../../../../core/statuses/awayLimits';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { fnShown } from '../../../../shared/lib/functions';
import { FekLink, useStore } from '../../../../shared/model';
import { AWAY_FIELDS, awayCmd, awayFek, awayText } from '../../model/awayLimitsView';
import { FekBack } from './FekBack';

/** The group; it is inside the `<Writable>` of the card. A limit of a closed function does not show. */
export function AwayLimitsBox() {
  const { state, run } = useStore();
  const s = state.settings;
  const save = (key: (typeof AWAY_FIELDS)[number]['key'], text: string) => {
    const cmd = awayCmd(s, key, text);
    if (cmd) void run(cmd, false);
  };
  const fields = AWAY_FIELDS.filter((f) => fnShown(s, f.fn, 'p'));
  if (!fields.length) return null;
  return (
    <div className="field">
      <span className="field__label" {...tipProps('unit.awayLimits')}>
        Όρια του νόμου (μέρες)
      </span>
      {fields.map((f) => (
        <div key={f.key} className="awlim">
          <span>
            <label className="field__label" htmlFor={'aw-' + f.key} {...tipProps(f.tip)}>
              {f.label}
            </label>
            {f.fek && <FekLink id={f.fek} />}
          </span>
          <input
            id={'aw-' + f.key}
            className="ui-input"
            type="number"
            min="1"
            placeholder="χωρίς"
            key={awayText(s, f.key)}
            defaultValue={awayText(s, f.key)}
            onBlur={(e) => save(f.key, e.target.value)}
          />
          <FekBack text={awayFek(s, f.key)} onBack={() => save(f.key, String(AWAY_LAW[f.key]))} />
        </div>
      ))}
      <span className="field__help">Κενό κουτί: χωρίς υπενθύμιση.</span>
    </div>
  );
}
