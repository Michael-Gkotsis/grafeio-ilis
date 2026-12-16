// «Δικά μου πεδία»: the form of ONE field (name, kind, for whom, list items).
//
// Purpose: `OwnFieldForm`: edits a `Draft`, shows the Greek reason it cannot be saved, and calls `onSave` with it.
// Does NOT: run the command (OwnFieldsDialog.tsx does).
// Owner layer: renderer/features/own-fields. Why: the manage window shows this form in place of its list.
// Covering test: test/levels-own-fields-ui.test.ts.
import { useState } from 'react';
import type { OwnKind, OwnWho } from '../../../../core/model/ownField';
import { KIND_WORD, OWN_MAX, WHO_WORD } from '../../../../core/people/ownFields';
import { Button, Select } from '../../../shared/ui';
import { draftProblem, kindLocked, type Draft } from '../model/view';
import type { OwnField } from '../../../../core/model/ownField';

/** Props of `OwnFieldForm`. `old` = the field that is changed (none = a new one); `all` = every field, for the name check. */
export interface OwnFieldFormProps {
  start: Draft;
  old?: OwnField;
  all: readonly OwnField[];
  onSave: (d: Draft) => void;
  onBack: () => void;
}

export function OwnFieldForm({ start, old, all, onSave, onBack }: OwnFieldFormProps) {
  const [d, setD] = useState<Draft>(start);
  const bad = draftProblem(d, all);
  const locked = kindLocked(old);
  return (
    <div className="ownf">
      <div className="field">
        <label className="field__label" htmlFor="ownf-name">
          Όνομα του πεδίου
        </label>
        <input
          id="ownf-name"
          className="ui-input"
          maxLength={OWN_MAX.name}
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
        />
      </div>
      <div className="field">
        <span className="field__label">Τι γράφεις</span>
        <Select
          aria-label="Είδος πεδίου"
          value={d.kind}
          disabled={locked}
          onChange={(e) => setD({ ...d, kind: e.target.value as OwnKind })}
        >
          {(Object.keys(KIND_WORD) as OwnKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_WORD[k]}
            </option>
          ))}
        </Select>
        {locked && (
          <small className="muted">Το είδος δεν αλλάζει όταν το πεδίο έχει τιμές. Κρύψ’ το και φτιάξε νέο.</small>
        )}
      </div>
      {d.kind === 'list' && (
        <div className="field">
          <label className="field__label" htmlFor="ownf-items">
            Επιλογές (μία σε κάθε γραμμή)
          </label>
          <textarea
            id="ownf-items"
            className="ui-input"
            rows={5}
            value={d.items}
            onChange={(e) => setD({ ...d, items: e.target.value })}
          />
        </div>
      )}
      <div className="field">
        <span className="field__label">Για ποιους</span>
        <Select aria-label="Για ποιους" value={d.who} onChange={(e) => setD({ ...d, who: e.target.value as OwnWho })}>
          {(Object.keys(WHO_WORD) as OwnWho[]).map((w) => (
            <option key={w} value={w}>
              {WHO_WORD[w]}
            </option>
          ))}
        </Select>
      </div>
      {d.name.trim() && bad && (
        <p className="note" role="status">
          {bad}
        </p>
      )}
      <div className="ownf__bar">
        <Button variant="outline" onClick={onBack}>
          ‹ Πίσω στη λίστα
        </Button>
        <Button variant="default" disabled={!!bad} why={bad || undefined} onClick={() => onSave(d)}>
          Αποθήκευση
        </Button>
      </div>
    </div>
  );
}
