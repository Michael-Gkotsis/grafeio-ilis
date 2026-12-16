// Stage 1 «Σετ» of the wizard «Οδηγός υπηρεσιών» (mockup A16): where the services go.
//
// Purpose: `StageSet` draws the choice «Στο σετ που ισχύει» / «Νέο σετ υπηρεσιών», for a new set «Από την αρχή» or «Όπως ένα σετ
//   που έχω», the name, and «Πότε το χρησιμοποιείς;».
// Does NOT: make the set (the command `addServices` does at the end) or put it in force (only «Μόνο φτιάξε το»: `setPhase`
//   changes every day, so the user picks the set in the Θέσεις).
// Owner layer: renderer/features/svc-wizard. Why: PB.3a (Michael 15/12).
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import type { ChangeEvent } from 'react';
import { phaseName } from '../../../../core/model/settingsAccess';
import { Select, type ValueEvent } from '../../../shared/ui';
import { countOf, setOptions } from '../model/draft';
import type { WizardModel } from '../model/useWizard';
import { Tile } from './Tile';

/** The name field of a new set: «ΦΡΟΥΡΑ» then the input. */
function nameField(m: WizardModel) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="sw-name">
        Όνομα *
      </label>
      <div className="sw-name">
        <span className="muted">ΦΡΟΥΡΑ</span>
        <input
          id="sw-name"
          className="ui-input"
          data-autofocus=""
          placeholder="π.χ. ΑΣΚΗΣΗ, ΓΙΟΡΤΕΣ"
          value={m.choice.name}
          onChange={(e: ChangeEvent<HTMLInputElement>) => m.setChoice({ name: e.target.value })}
        />
      </div>
      <span className="field__help">Με κεφαλαία, όπως στο Excel (π.χ. «ΦΡΟΥΡΑ ΑΣΚΗΣΗ 22-12-2026.xlsx»).</span>
    </div>
  );
}

/** «Από την αρχή» or «Όπως ένα σετ που έχω» with the set to copy. */
function howTiles(m: WizardModel) {
  const { st, choice, setChoice } = m;
  const now = st.phase || 'sven';
  return (
    <>
      <div className="sw-tiles sw-tiles--2">
        <Tile
          title="Από την αρχή"
          help="Κενό σετ. Φτιάχνεις κάθε υπηρεσία στο επόμενο βήμα. Το έντυπο ξεκινά άδειο."
          tag="Νέο"
          on={choice.how === 'empty'}
          onPick={() => setChoice({ how: 'empty', from: now })}
        />
        <Tile
          title="Όπως ένα σετ που έχω"
          help="Παίρνει τις υπηρεσίες, τις θέσεις και τον χάρτη του εντύπου. Οι κοινές θέσεις κρατούν το ιστορικό τους."
          on={choice.how === 'copy'}
          onPick={() => setChoice({ how: 'copy' })}
        />
      </div>
      {choice.how === 'copy' && (
        <div className="field">
          <label className="field__label" htmlFor="sw-from">
            Αντίγραφο του
          </label>
          <Select
            id="sw-from"
            className="ui-input"
            value={choice.from}
            onChange={(e: ValueEvent) => setChoice({ from: e.target.value })}
          >
            {setOptions(st).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      )}
    </>
  );
}

/** Stage 1. */
export function StageSet({ m }: { m: WizardModel }) {
  const { st, choice, setChoice } = m;
  const now = st.phase || 'sven';
  return (
    <div className="sw-stage">
      <div className="sw-tiles sw-tiles--2">
        <Tile
          title={'Στο σετ που ισχύει: ' + phaseName(st, now)}
          help={countOf(st, now) + ' υπηρεσίες · πρόσθεσε κι άλλες'}
          on={choice.where === 'current'}
          onPick={() => setChoice({ where: 'current', from: now })}
        />
        <Tile
          title="Νέο σετ υπηρεσιών"
          help="π.χ. για άσκηση ή για τις γιορτές"
          on={choice.where === 'new'}
          onPick={() => setChoice({ where: 'new' })}
        />
      </div>
      {choice.where === 'new' && (
        <>
          {howTiles(m)}
          {nameField(m)}
          <fieldset className="field">
            <legend className="field__label">Πότε το χρησιμοποιείς;</legend>
            <div className="sw-tiles sw-tiles--2">
              <Tile title="Μόνο φτιάξε το" help="Το διαλέγεις μετά στις Θέσεις" on onPick={() => {}} />
            </div>
            <span className="field__help">
              Το σετ που ισχύει αλλάζει από τις Θέσεις: ρωτά πρώτα, γιατί αλλάζει όλες τις μέρες.
            </span>
          </fieldset>
        </>
      )}
    </div>
  );
}
