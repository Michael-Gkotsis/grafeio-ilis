// The group of own fields at the end of the form of a new soldier or cadre member.
//
// Purpose: `useNewOwn` = the group to draw, whether something is typed in it, what the command takes (`take`) and `reset`
//   (an empty group for the next person).
// Does NOT: run the command (the form does) or draw anything when no field asks to be in the form.
// Owner layer: renderer/entities/own-field. Why: both forms are features; a feature may not import a feature.
// Covering test: test/own-fields-new.test.ts.
import { useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { typeOf } from '../../../../core/people/ownFields';
import { useCapsInput, useReadOnly, useStore, type CapsInput } from '../../../shared/model';
import { newFields, newOwn } from '../model/values';
import { useDeskNames } from '../model/useDeskNames';
import { ValueInput } from './ValueInput';

/** The class of one field in the grid: a long text and a list of ticks take the line. */
export const wideClass = (f: OwnField): string =>
  typeOf(f) === 'long' || typeOf(f) === 'many' ? 'field ownf__wide' : 'field';

interface GroupProps {
  fields: OwnField[];
  draft: Record<string, string>;
  typed: Record<string, string>;
  caps: CapsInput;
  onChange: (id: string, v: string) => void;
  onType: (id: string, v: string) => void;
}

function Group({ fields, draft, typed, caps, onChange, onType }: GroupProps) {
  return (
    <div className="ownf__new-person">
      <h3 className="ownf__head">Δικά μου πεδία</h3>
      <div className="ownf__grid">
        {fields.map((f) => (
          <div className={wideClass(f)} key={f.id}>
            <ValueInput
              f={f}
              value={draft[f.id] ?? ''}
              stored=""
              typed={typed[f.id] ?? ''}
              caps={caps}
              onChange={(v) => onChange(f.id, v)}
              onType={(v) => onType(f.id, v)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** `who` 'p' = «Νέος στρατιώτης», 'c' = «Νέο στέλεχος»; `on` false = the form of a person who exists. */
export function useNewOwn(who: 'p' | 'c', on = true) {
  const { state } = useStore();
  const { desk } = useDeskNames();
  // an order to an office below: its fields are not this PC's to fill
  const readOnly = useReadOnly();
  const caps = useCapsInput();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [gen, setGen] = useState(0);
  const fields = on && !readOnly ? newFields(state, who, desk) : [];
  const node = fields.length ? (
    <Group
      key={'own' + gen}
      fields={fields}
      draft={draft}
      typed={typed}
      caps={caps}
      onChange={(id, v) => setDraft((d) => ({ ...d, [id]: v }))}
      onType={(id, v) => setTyped((d) => ({ ...d, [id]: v }))}
    />
  ) : null;
  return {
    node,
    dirty: Object.values(draft).some(Boolean) || Object.values(typed).some((t) => t.trim()),
    take: () => newOwn(fields, draft, typed),
    reset: () => {
      setDraft({});
      setTyped({});
      setGen((g) => g + 1);
    },
  };
}
