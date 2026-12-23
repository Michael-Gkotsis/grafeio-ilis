// «Διοικητής»: which level of command gave a penalty.
// Purpose: `LevelField`, the select of `PUN_LEVELS` with «Δεν το γράφω» first, and the «ΦΕΚ» tip next to its label.
// Does NOT: judge the days (core/statuses/punLevels.ts `punWarnings`, drawn by PunWarnings.tsx) or save.
// Owner layer: renderer/entities/pun. Why: the same field in «Δήλωση κατάστασης» and in the status of a στέλεχος.
// @decision Michael 23/12 (ΦΕΚ proposal 6).
// Covering test: test/pun-window.test.ts, test/cadre-pun.test.ts.
import { PUN_LEVELS } from '../../../../core/statuses/punLevels';
import { tipProps } from '../../../shared/lib/fieldTips';
import { FekLink } from '../../../shared/model';
import { Select, type ValueEvent } from '../../../shared/ui';

/** Props of {@link LevelField}; `value` = a level id, '' = not written. */
export interface LevelFieldProps {
  id: string;
  value: string;
  onChange: (level: string) => void;
}

/** The select, `''` first. */
export function LevelField({ id, value, onChange }: LevelFieldProps) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id} {...tipProps('declare.level')}>
        Διοικητής <FekLink id="punLevels" tipOnly />
      </label>
      <Select id={id} className="ui-input" value={value} onChange={(e: ValueEvent) => onChange(String(e.target.value))}>
        <option value="">Δεν το γράφω</option>
        {PUN_LEVELS.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
