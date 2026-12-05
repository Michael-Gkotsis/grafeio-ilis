// Έντυπα › form page, step 4 «Ποιοι μπαίνουν»: the filter parts of `StepPick`: the grid of the conditions, one group
// or many groups (Ή), «Πόσοι», and the choices of a random draw.
// Purpose: `filtOne`, `filtMulti`, `howMany`, `randomOpts`.
// Does NOT: keep the choices (model/stepPick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`StepPick`); htm became TSX with the same
//   markup.
// Covering test: test/rep-page.test.ts, test/reports-conds.test.ts.
import { Fragment } from 'react';
import { REP_CONDS, setGroupCond, type RepPick } from '../../../../../shared/reports';
import { Alert, Icon, Segmented } from '../../../../shared/ui';
import { gWords, gval, setMode, type CondSet, type StepPickModel } from '../../model/stepPick';

// the conditions of the group gi, each with «Όλοι / ναι / όχι»
function condGrid({ gs, pk, upd }: StepPickModel, gi: number) {
  return (
    <div className="rep-conds">
      {REP_CONDS.map((c) => (
        <Fragment key={c.id}>
          <span>{c.label}</span>
          <Segmented
            small={true}
            value={gval(gs[gi], c.id)}
            onChange={(v) => upd({ pick: setGroupCond(pk, gi, c.id, v) })}
            items={[
              { value: 'any', label: 'Όλοι' },
              { value: 'yes', label: c.yes },
              { value: 'no', label: c.no },
            ]}
          />
        </Fragment>
      ))}
    </div>
  );
}

// «Μόνο όσα δηλώθηκαν τη μέρα του εντύπου»
function stNewBox({ pk, upd }: StepPickModel) {
  return (
    <label
      className="ui-checkrow"
      data-tip="Τα φίλτρα ιατρικό, ποινή, άδεια, εισαγωγή και οι στήλες καταστάσεων κοιτάνε μόνο όσα ξεκινούν τη μέρα του εντύπου, όχι ό,τι ισχύει γενικά."
    >
      <input
        type="checkbox"
        className="ui-check"
        checked={!!pk.stNew}
        onChange={(e) => upd({ pick: { ...pk, stNew: e.target.checked ? true : undefined } })}
      />
      Μόνο όσα δηλώθηκαν τη μέρα του εντύπου (ιατρικά, ποινές, άδειες, εισαγωγές)
    </label>
  );
}

/** The filters of a table with one group. */
export function filtOne(k: StepPickModel) {
  const { nPass, copyG } = k;
  return (
    <div className="rep-filt">
      <span className="field__label">
        {'Φίλτρα '}
        <small className="muted">
          {'(συνδυάζονται: μπαίνουν όσοι περνούν όλα · τώρα '}
          {nPass})
        </small>
      </span>
      {condGrid(k, 0)}
      <button type="button" className="rep-addg" onClick={() => copyG(0)}>
        + Ή άλλη ομάδα
      </button>
      {stNewBox(k)}
    </div>
  );
}

// a group of the list: its line (the open one says «όλα μαζί (ΚΑΙ)», the others say their filters in words) and, when
// open, its conditions
function groupCard(k: StepPickModel, g: CondSet, gi: number) {
  const { og, gCount, setOpenG, copyG, delG } = k;
  return (
    <Fragment key={gi}>
      {gi > 0 && (
        <div className="rep-or" aria-hidden="true">
          <span>Ή</span>
        </div>
      )}
      <div className={'rep-g' + (gi === og ? ' rep-g--open' : '')}>
        <div className="rep-g__head">
          <b>
            {'Ομάδα '}
            {gi + 1}
          </b>
          {gi === og ? (
            <small className="muted">
              {'όλα μαζί (ΚΑΙ) · '}
              {gCount[gi]}
              {' άτομα'}
            </small>
          ) : (
            <>
              <span className="rep-g__sum">{gWords(g) || <i className="muted">Κενή ομάδα: μπαίνουν όλοι</i>}</span>
              <small className="muted">
                {'· '}
                {gCount[gi]}
                {' άτομα'}
              </small>
            </>
          )}
          <span className="rep-g__acts">
            {gi !== og && (
              <button type="button" className="rep-g__b" onClick={() => setOpenG(gi)}>
                Άλλαξε
              </button>
            )}
            <button type="button" className="rep-g__b" onClick={() => copyG(gi)}>
              Αντιγραφή
            </button>
            <button
              type="button"
              className="rep-g__b"
              aria-label={'Διαγραφή ομάδας ' + (gi + 1)}
              data-tip="Διαγραφή ομάδας"
              onClick={() => delG(gi)}
            >
              {Icon.x}
            </button>
          </span>
        </div>
        {gi === og && condGrid(k, gi)}
        {gi === og && !gWords(g) && <small className="muted">Κενή ομάδα: μπαίνουν όλοι</small>}
      </div>
    </Fragment>
  );
}

/** The filters of a table with two or more groups (a person goes in when he passes one of them). */
export function filtMulti(k: StepPickModel) {
  const { nPass, gs, og, copyG } = k;
  return (
    <div className="rep-filt">
      <span className="field__label">
        {'Φίλτρα '}
        <small className="muted">
          {'(μπαίνει όποιος περνά μία από τις ομάδες · τώρα '}
          {nPass})
        </small>
      </span>
      <div className="rep-groups">{gs.map((g, gi) => groupCard(k, g, gi))}</div>
      <button type="button" className="rep-addg" onClick={() => copyG(og)}>
        + Ή άλλη ομάδα
      </button>
      <span className="field__label rep-gall">Για όλες τις ομάδες</span>
      {stNewBox(k)}
    </div>
  );
}

/** «Πόσοι»: all, the first Ν, Ν random (not for a table 2, 3…), and «Ισομερώς από κάθε θάλαμο». */
export function howMany(k: StepPickModel) {
  const { pk, set, sub, soldiers } = k;
  return (
    <div className="rep-opts">
      <span className="field__label">Πόσοι</span>
      <Segmented<RepPick['mode']>
        small={true}
        value={pk.mode}
        onChange={(mode) => setMode(k, mode)}
        items={[
          { value: 'all', label: 'Όλοι' },
          { value: 'first', label: 'Οι πρώτοι Ν' },
          ...(sub ? [] : [{ value: 'random' as const, label: 'Ν τυχαίοι' }]),
        ]}
      />
      {pk.mode !== 'all' && (
        <input
          type="number"
          min="1"
          className="ui-input rep-n"
          aria-label="Πόσοι"
          value={pk.n || 10}
          onChange={(e) => set({ n: Math.max(1, +e.target.value || 1) })}
        />
      )}
      {pk.mode === 'random' && soldiers && (
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            checked={!!pk.even}
            onChange={(e) => set({ even: e.target.checked })}
          />
          Ισομερώς από κάθε θάλαμο
        </label>
      )}
    </div>
  );
}

/** The choices of a random draw: fair turn, not those of the last days, and how the draw works. */
export function randomOpts({ pk, set }: StepPickModel) {
  return (
    <>
      <label className="ui-checkrow">
        <input
          type="checkbox"
          className="ui-check"
          checked={!!pk.fair}
          onChange={(e) => set({ fair: e.target.checked })}
        />
        Πρώτα όσοι βγήκαν λιγότερες φορές σε αυτό το έντυπο (η μέτρηση ξεκινά από την αρχή με τη Νέα ΕΣΣΟ)
      </label>
      <div className="rep-inline">
        <label className="ui-checkrow">
          <input
            type="checkbox"
            className="ui-check"
            checked={!!pk.gap}
            onChange={(e) => set({ gap: e.target.checked ? 1 : undefined })}
          />
          Όχι όσοι βγήκαν σε αυτό το έντυπο τις τελευταίες
        </label>
        <input
          type="number"
          min="1"
          max="30"
          className="ui-input rep-n"
          aria-label="Μέρες"
          disabled={!pk.gap}
          value={pk.gap || 1}
          onChange={(e) => set({ gap: Math.min(30, Math.max(1, +e.target.value || 1)) })}
        />
        <span>{(pk.gap || 1) === 1 ? 'μέρα' : 'μέρες'}</span>
      </div>
      <Alert tone="info">
        <b>Πώς δουλεύει η κλήρωση.</b>
        {
          ' Δεξιά είναι μια κλήρωση: με ⟳ δίπλα σε κάποιον μπαίνει άλλος τυχαίος, με ✕ τον βγάζεις, με «Βάλε συγκεκριμένο» βάζεις όποιον θέλεις, με «⟳ Ξανά τυχαία» αλλάζουν όλοι. Αν αλλάξεις φίλτρα ή πόσοι, μένουν όσοι περνούν ακόμα. '
        }
        <b>Αυτοί ακριβώς</b>
        {
          ' βγαίνουν αν πατήσεις «Αποθήκευση και Βγάλε». Τις επόμενες φορές, από το «Βγάλε…» στη λίστα, γίνεται νέα κλήρωση και τη βλέπεις (και την αλλάζεις) πριν βγει.'
        }
      </Alert>
    </>
  );
}
