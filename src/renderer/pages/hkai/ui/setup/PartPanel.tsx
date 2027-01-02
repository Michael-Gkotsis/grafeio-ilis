// The panel of an own part of the back page: its title, where its lines come from and how a person is written.
// Purpose: `PartPanel` keeps a draft of one `HkPart`, shows the line of today and saves it with ONE command; «Διαγραφή» takes the part out.
// Does NOT: move the part (the list does) or count (core/hkai/hkOwnParts.ts makes the line).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): «+ Νέα ενότητα…» adds a part from any list.
// Covering test: test/pc6c-parts-screen.test.ts.
import { svcIds } from '../../../../../core/model/splitLy';
import { useEffect, useState } from 'react';
import { hkOwnLine } from '../../../../../core/hkai/hkOwnParts';
import type { HkPart, HkPartSrc } from '../../../../../core/model/hkaiSettings';
import { HK_PART_TITLE_MAX } from '../../../../../core/model/hkaiSettings';
import { usePending } from '../../../../shared/lib/pending';
import { useStore, useWordSample } from '../../../../shared/model';
import { Alert, Button, Select, ValueText, useToast, type ValueEvent } from '../../../../shared/ui';
import { partDirty, partProblem, stateChoices, svcChoices } from '../../model/partsEdit';
import type { BackEdit } from '../../model/useBackEdit';
import { FmtField } from './FmtField';

/** The source of the part, as the fields that choose it. */
function SrcFields({ part, patch }: { part: HkPart; patch: (p: Partial<HkPart>) => void }) {
  const { state, today } = useStore();
  const sample = useWordSample(today);
  const src: HkPartSrc = part.src;
  if (src.k === 'text')
    return (
      <div className="field">
        <span className="field__label">Κείμενο</span>
        <ValueText
          label="Κείμενο της ενότητας"
          value={src.text}
          onChange={(text) => patch({ src: { k: 'text', text } })}
          sample={sample}
        />
      </div>
    );
  if (src.k === 'state')
    return (
      <div className="field">
        <span className="field__label">Άτομα της στήλης</span>
        <Select
          className="ui-select"
          aria-label="Στήλη της ΗΚΑΙ"
          value={src.col}
          onChange={(e: ValueEvent) => patch({ src: { k: 'state', col: String(e.target.value) } })}
        >
          {stateChoices(state.settings).map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </Select>
      </div>
    );
  const ids = new Set(src.ids.flatMap(svcIds)); // an old «Λ/Υ και Δ/Υ» shows as both ticked
  return (
    <fieldset className="field hkback__svcs">
      <legend className="field__label">Υπηρεσίες</legend>
      {svcChoices(state.settings).map(([id, name]) => (
        <label key={id} className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={ids.has(id)}
            onChange={(e) =>
              patch({ src: { k: 'svc', ids: e.target.checked ? [...ids, id] : [...ids].filter((x) => x !== id) } })
            }
          />
          <span>{name}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** The panel; `key` it by the id of the part so a new part starts a new draft. */
export function PartPanel({ part: saved, edit, onGone }: { part: HkPart; edit: BackEdit; onGone: () => void }) {
  const { state, today } = useStore();
  const toast = useToast();
  const [draft, setDraft] = useState<HkPart>(saved);
  const sig = JSON.stringify(saved);
  // why: the draft follows the saved part after an undo
  useEffect(() => setDraft(saved), [sig]);
  const dirty = partDirty(draft, saved);
  const why = partProblem(draft, edit.parts.length, false);
  const save = async () => {
    if (why) return false;
    const ok = await edit.savePart(draft, 'ενότητα πίσω σελίδας: ' + draft.title);
    if (ok) toast({ text: 'Η ενότητα αποθηκεύτηκε.' });
    return ok;
  };
  usePending(dirty, { label: 'Ενότητα της πίσω σελίδας', save, discard: () => setDraft(saved) });
  const patch = (p: Partial<HkPart>) => setDraft({ ...draft, ...p });
  const line = hkOwnLine(state, today, draft);
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">{saved.title || 'Νέα ενότητα'}</h3>
      <label className="field">
        <span className="field__label">Τίτλος</span>
        <input
          className="ui-input"
          maxLength={HK_PART_TITLE_MAX}
          value={draft.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </label>
      <SrcFields part={draft} patch={patch} />
      {draft.src.k !== 'text' && (
        <FmtField
          label="Η γραμμή γράφει"
          value={draft.fmt ?? ''}
          onChange={(fmt) => patch({ fmt: fmt || undefined })}
        />
      )}
      <p className="note hkback__sample">Σήμερα γράφει: {line || '(τίποτα: κανείς δεν είναι εδώ σήμερα)'}</p>
      {why && <Alert tone="warn">{why}</Alert>}
      <div className="toolbar">
        <Button size="sm" disabled={!dirty || !!why} why={why ?? 'Δεν έχεις αλλάξει κάτι'} onClick={save}>
          Αποθήκευση
        </Button>
        {dirty && (
          <Button size="sm" variant="ghost" onClick={() => setDraft(saved)}>
            Άκυρο
          </Button>
        )}
        <Button
          size="sm"
          variant="destructive"
          onClick={async () => {
            if (await edit.removePart(saved.id)) {
              toast({ text: 'Η ενότητα βγήκε από την πίσω σελίδα.' });
              onGone();
            }
          }}
        >
          Διαγραφή
        </Button>
      </div>
    </div>
  );
}
