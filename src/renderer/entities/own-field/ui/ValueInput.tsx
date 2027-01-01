// The input of one own field in the window of a card, by its type.
//
// Purpose: `ValueInput`: label and control. `many` = check boxes and, when the list may grow, a box + «+ Στη λίστα»;
//   `one` = the list with a way to type a new choice.
// Does NOT: run a command or check the value (model/values.ts, the handler).
// Owner layer: renderer/entities/own-field. Why: the card window, the new-person forms and the table share it.
// Covering test: test/own-fields-types-ui.test.ts, test/own-fields-new.test.ts.
import { useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { OWN_MAX, splitMany, typeOf } from '../../../../core/people/ownFields';
import type { CapsInput } from '../../../shared/model';
import { Button, ChoiceField, DateField, Segmented, Select, TimeField } from '../../../shared/ui';
import { addChoice, choicesOf, shownItems } from '../model/values';

/** Props of `ValueInput`. `stored` = the saved value; `typed` = the text of the «new choice» box of a `many` field. */
export interface ValueInputProps {
  f: OwnField;
  value: string;
  stored: string;
  typed: string;
  caps: CapsInput;
  onChange: (value: string) => void;
  onType: (typed: string) => void;
}

const YES_NO = [
  { value: '', label: '—' },
  { value: '1', label: 'Ναι' },
  { value: '0', label: 'Όχι' },
];

const OLD = ' (παλιό)';

function ManyInput({ f, value, stored, typed, caps, onChange, onType }: ValueInputProps) {
  const [extra, setExtra] = useState<string[]>([]);
  const [error, setError] = useState('');
  const chosen = splitMany(value);
  const tick = (c: string, on: boolean) => onChange((on ? [...chosen, c] : chosen.filter((x) => x !== c)).join(', '));
  const add = () => {
    if (!typed.trim()) return;
    const next = addChoice(f, value, typed);
    if ('error' in next) return setError(next.error);
    setError('');
    setExtra([...extra, next.name]);
    onChange(next.value);
    onType('');
  };
  return (
    <>
      <span className="field__label">{f.name}</span>
      <div className="ownf__ticks">
        {choicesOf(f, stored, value, extra).map((c) => (
          <label className="ownf__tick" key={c}>
            <input type="checkbox" checked={chosen.includes(c)} onChange={(e) => tick(c, e.target.checked)} />
            {c}
            {splitMany(stored).includes(c) && !f.items?.includes(c) ? OLD : ''}
          </label>
        ))}
      </div>
      {f.grow !== false && (
        <div className="ownf__new">
          <input
            className="ui-input"
            aria-label={'Νέα επιλογή: ' + f.name}
            maxLength={OWN_MAX.item}
            value={typed}
            onChange={(e) => onType(caps.text(e))}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <Button variant="outline" onClick={add}>
            + Στη λίστα
          </Button>
        </div>
      )}
      {error && (
        <p className="note" role="status">
          {error}
        </p>
      )}
    </>
  );
}

function OneInput({ f, value, stored, caps, onChange }: ValueInputProps) {
  const shown = shownItems(f);
  // his own value stays in the list also when the choice is hidden or gone
  const old = stored && !shown.includes(stored) ? stored : '';
  const oldWord = old && !f.items?.includes(old) ? old + OLD : old;
  const options = old ? [oldWord, ...shown] : shown;
  const word = old && value === old ? oldWord : value;
  const pick = (v: string) => onChange(old && v === oldWord ? old : v);
  if (f.grow !== false)
    return (
      <ChoiceField
        label={f.name}
        value={word}
        options={options}
        otherLabel="Νέα επιλογή…"
        caps={caps.on}
        onChange={pick}
      />
    );
  return (
    <>
      <span className="field__label">{f.name}</span>
      <Select aria-label={f.name} value={word} onChange={(e) => pick(e.target.value)}>
        <option value="">—</option>
        {options.map((i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </Select>
    </>
  );
}

function Plain({ f, value, caps, onChange }: ValueInputProps) {
  const t = typeOf(f);
  if (t === 'long')
    return (
      <textarea
        className="ui-input"
        aria-label={f.name}
        rows={4}
        maxLength={OWN_MAX.long}
        value={value}
        onChange={(e) => onChange(caps.text(e))}
      />
    );
  if (t === 'date')
    return <DateField aria-label={f.name} clearable={true} value={value} onChange={(e) => onChange(e.target.value)} />;
  if (t === 'yes') return <Segmented label={f.name} value={value} items={YES_NO} onChange={onChange} />;
  const text = t === 'text';
  return (
    <input
      className="ui-input"
      aria-label={f.name}
      inputMode={t === 'num' ? 'decimal' : t === 'phone' ? 'tel' : undefined}
      maxLength={t === 'phone' ? OWN_MAX.phone : OWN_MAX.text}
      value={value}
      onChange={(e) => onChange(text ? caps.text(e) : e.target.value)}
    />
  );
}

export function ValueInput(props: ValueInputProps) {
  const { f, value, onChange } = props;
  const t = typeOf(f);
  if (t === 'many') return <ManyInput {...props} />;
  if (t === 'one') return <OneInput {...props} />;
  if (t === 'time') return <TimeField label={f.name} value={value} onChange={onChange} />;
  return (
    <>
      <span className="field__label">{f.name}</span>
      <Plain {...props} />
    </>
  );
}
