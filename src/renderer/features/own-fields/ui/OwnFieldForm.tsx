// «Νέο πεδίο» / «Άλλαξε πεδίο»: the window of ONE field (name, type, choices, for whom, the tab of the card).
//
// Purpose: `OwnFieldForm`: edits a `Draft`, shows the Greek reason it cannot be saved, and calls `onSave` with it.
// Does NOT: run the command (OwnFieldsDialog.tsx does).
// Owner layer: renderer/features/own-fields. Why: the manage window shows this window in place of its list.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-types-ui.test.ts.
import { useState } from 'react';
import { END_MAX } from '../../../../core/ends/endDays';
import type { OwnField, OwnWho } from '../../../../core/model/ownField';
import { OWN_MAX, WHO_WORD, isListType, livingVals } from '../../../../core/people/ownFields';
import { useCapsInput, useStore } from '../../../shared/model';
import { Button, Dialog, Select, Switch } from '../../../shared/ui';
import { WARN_START, draftProblem, draftTab, typeAllowed, type CardTab, type Draft } from '../model/view';
import { ChoiceRows } from './ChoiceRows';
import { TypeTiles } from './TypeTiles';

/** Props of `OwnFieldForm`. `old` = the field that is changed (none = a new one); `all` = every field, for the name check. */
export interface OwnFieldFormProps {
  start: Draft;
  old?: OwnField;
  all: readonly OwnField[];
  onSave: (d: Draft) => void;
  onBack: () => void;
}

const TAB_WORD: Record<CardTab, string> = { info: 'Στοιχεία', admin: 'Διοικητικά', pers: 'Προσωπικά' };

const IN_NEW: Record<OwnWho, string> = {
  p: 'Να φαίνεται και στο «Νέος στρατιώτης»',
  c: 'Να φαίνεται και στο «Νέο στέλεχος»',
  pc: 'Να φαίνεται και στη φόρμα νέου στρατιώτη ή στελέχους',
};

/** «Για ποιους» and «Θέση στην καρτέλα», side by side. */
function PlaceSelects({ d, onChange }: { d: Draft; onChange: (d: Draft) => void }) {
  const tabs = (Object.keys(TAB_WORD) as CardTab[]).filter((t) => d.who !== 'c' || t !== 'admin');
  return (
    <div className="ownf__pair">
      <div className="field">
        <span className="field__label">Για ποιους</span>
        <Select
          aria-label="Για ποιους"
          value={d.who}
          onChange={(e) => onChange({ ...d, who: e.target.value as OwnWho })}
        >
          {(Object.keys(WHO_WORD) as OwnWho[]).map((w) => (
            <option key={w} value={w}>
              {WHO_WORD[w]}
            </option>
          ))}
        </Select>
      </div>
      <div className="field">
        <span className="field__label">Θέση στην καρτέλα</span>
        <Select
          aria-label="Θέση στην καρτέλα"
          value={draftTab(d)}
          onChange={(e) => onChange({ ...d, tab: e.target.value as CardTab })}
        >
          {tabs.map((t) => (
            <option key={t} value={t}>
              {TAB_WORD[t]}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

/** «Ειδοποίηση πριν τη μέρα» of a date field, with the days when it is on. */
function WarnRow({ d, onChange }: { d: Draft; onChange: (d: Draft) => void }) {
  return (
    <div className="ownf__warn">
      <Switch
        label="Ειδοποίηση πριν τη μέρα"
        checked={d.warn !== null}
        onChange={(on) => onChange({ ...d, warn: on ? String(WARN_START) : null })}
      >
        Ειδοποίηση πριν τη μέρα
      </Switch>
      {d.warn !== null && (
        <label className="ownf__days">
          <input
            className="ui-input"
            type="number"
            min={0}
            max={END_MAX}
            aria-label="Πόσες μέρες πριν"
            value={d.warn}
            onChange={(e) => onChange({ ...d, warn: e.target.value })}
          />
          <span>μέρες πριν</span>
        </label>
      )}
    </div>
  );
}

export function OwnFieldForm({ start, old, all, onSave, onBack }: OwnFieldFormProps) {
  const [d, setD] = useState<Draft>(start);
  const caps = useCapsInput();
  const { state } = useStore();
  const bad = draftProblem(d, all);
  return (
    <Dialog
      title={old ? 'Άλλαξε πεδίο' : 'Νέο πεδίο'}
      onClose={onBack}
      dirty={JSON.stringify(d) !== JSON.stringify(start)}
      footer={
        <>
          <Button variant="outline" onClick={onBack}>
            Άκυρο
          </Button>
          <Button variant="default" disabled={!!bad} why={bad || undefined} onClick={() => onSave(d)}>
            Αποθήκευση
          </Button>
        </>
      }
    >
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
      <TypeTiles value={d.type} allowed={(t) => typeAllowed(old && { ...old, vals: livingVals(old, state) }, t)} onPick={(type) => setD({ ...d, type })} />
      {isListType(d.type) && (
        <ChoiceRows rows={d.choices} caps={caps} onChange={(choices) => setD({ ...d, choices })} />
      )}
      {d.type === 'date' && <WarnRow d={d} onChange={setD} />}
      <PlaceSelects d={d} onChange={setD} />
      {isListType(d.type) && (
        <Switch
          label="Όποιος συμπληρώνει μπορεί να προσθέτει επιλογές"
          checked={d.grow}
          onChange={(grow) => setD({ ...d, grow })}
        >
          Όποιος συμπληρώνει μπορεί να προσθέτει επιλογές
        </Switch>
      )}
      <Switch label={IN_NEW[d.who]} checked={!!d.inNew} onChange={(inNew) => setD({ ...d, inNew })}>
        {IN_NEW[d.who]}
      </Switch>
      {d.name.trim() && bad && (
        <p className="note" role="status">
          {bad}
        </p>
      )}
    </Dialog>
  );
}
