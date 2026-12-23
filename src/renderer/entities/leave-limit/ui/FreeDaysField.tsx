// «Μέρες που δεν χρεώνονται» of a leave window: the number, what it is made of and a warning when it looks too big.
// Purpose: `FreeDaysField`, the same field in the declaration and in the approval of a request.
// Does NOT: work the number out (model/kinds.ts) or block anything: the warning only warns.
// Owner layer: renderer/entities/leave-limit. Covering test: test/leave-ready-ui.test.ts.
// @decision Michael 23/12 (ΦΕΚ proposal 8).
import type { ChangeEvent } from 'react';
import { TRAVEL_DAYS } from '../../../../core/leaves/freeDays';
import { dow, type ISODate } from '../../../../core/lib/dates';
import { tipProps } from '../../../shared/lib/fieldTips';
import { FekLink } from '../../../shared/model/FekLink';
import { Alert } from '../../../shared/ui';

/** Props of {@link FreeDaysField}. */
export interface FreeDaysFieldProps {
  id: string;
  /** The text of the field: typed or proposed; '' = none. */
  value: string;
  /** The non-working days at the start and at the end of the leave. */
  edge: ISODate[];
  /** Digits only. */
  onChange: (value: string) => void;
}

const TRAVEL_TEXT = 'ως ' + TRAVEL_DAYS + ' μέρες ταξιδιού';

export function FreeDaysField({ id, value, edge, onChange }: FreeDaysFieldProps) {
  const list = edge.map((x) => dow(x) + ' ' + x.slice(8)).join(', ');
  const typed = Number(value) || 0;
  return (
    <div className="field">
      <span>
        <label className="field__label" htmlFor={id} {...tipProps('declare.free')}>
          Μέρες που δεν χρεώνονται
        </label>{' '}
        <FekLink id="leaveFree" />
      </span>
      <input
        id={id}
        className="ui-input"
        inputMode="numeric"
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value.replace(/\D/g, ''))}
      />
      <span className="field__help">
        {list && list + '. '}Μπορείς να βάλεις και {TRAVEL_TEXT}.
      </span>
      {typed > edge.length + TRAVEL_DAYS && (
        <Alert tone="warn">
          <span>
            Οι αργίες και τα ΣΚ είναι {edge.length} και για ταξίδι βάζεις ως {TRAVEL_DAYS} μέρες. Έλεγξε το {typed}.
          </span>
        </Alert>
      )}
    </div>
  );
}
