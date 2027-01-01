// Έντυπα › form page, step «Ποιοι μπαίνουν»: the parts of `StepPick` below the conditions: the groups of conditions
// (Ή), «Πόσοι» with the choices of a draw, and «Περισσότερες επιλογές» (the order, «Πάντα μέσα», «Ποτέ», another group
// of conditions, «Μόνο όσα δηλώθηκαν τη μέρα»).
// Purpose: `groupsPart`, `howMany`, `randomOpts`, `morePart`.
// Does NOT: keep the choices (model/stepPick.ts) or draw the rows of the conditions (ui/steps/PickConds.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`StepPick`); Έντυπα redesign step D gave
//   the parts their new order and words (plan `designs/entypa-ux-2026-12-05/sxedio.md` section 4.3).
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts.
import { OWN_KEY } from '../../../../../core/reports/ownCols';
import { fieldsFor } from '../../../../../core/people/ownFields';
import { Fragment } from 'react';
import { sortsOf, type RepPick, type RepSort } from '../../../../../shared/reports';
import { PersonPicker } from '../../../../entities/person';
import { Icon, Segmented, Switch, Select } from '../../../../shared/ui';
import { moreWords } from '../../model/pickRows';
import { statusWords } from '../../model/repShown';
import { gWords, setMode, type CondSet, type StepPickModel } from '../../model/stepPick';
import { addRow, condRows } from './PickConds';

// «Μόνο όσα δηλώθηκαν τη μέρα του εντύπου»
function stNewBox({ pk, upd, state }: StepPickModel) {
  const one = statusWords(state.settings, false);
  const many = statusWords(state.settings, true);
  return (
    <label
      className="ui-checkrow"
      data-tip={
        (one ? 'Οι όροι ' + one + ' και οι' : 'Οι') +
        ' στήλες καταστάσεων κοιτάνε μόνο όσα ξεκινούν τη μέρα του εντύπου, όχι ό,τι ισχύει γενικά.'
      }
    >
      <input
        type="checkbox"
        className="ui-check"
        checked={!!pk.stNew}
        onChange={(e) => upd({ pick: { ...pk, stNew: e.target.checked ? true : undefined } })}
      />
      {'Μόνο όσα δηλώθηκαν τη μέρα του εντύπου' + (many ? ' (' + many + ')' : '')}
    </label>
  );
}

// a group of the list: its line (the open one says «όλα μαζί (ΚΑΙ)», the others say their conditions in words) and,
// when open, its conditions as rows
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
        {gi === og && (
          <div className="repick__box repick__box--in">
            {condRows(k, gi)}
            {addRow(k, gi, !gWords(g))}
          </div>
        )}
      </div>
    </Fragment>
  );
}

/** The groups of conditions of a table with two or more (a person goes in when he passes one of them). */
export function groupsPart(k: StepPickModel) {
  const { gs, og, copyG } = k;
  return (
    <>
      <div className="rep-groups">{gs.map((g, gi) => groupCard(k, g, gi))}</div>
      <button type="button" className="rep-addg" onClick={() => copyG(og)}>
        + Ή άλλη ομάδα όρων
      </button>
    </>
  );
}

/** «Πόσοι»: all, the first Ν, Ν by a draw (not for a table 2, 3…). `onDraw` = the user chose the draw. */
export function howMany(k: StepPickModel, onDraw?: () => void) {
  const { pk, set, sub } = k;
  return (
    <div className="rep-opts">
      <span className="field__label">Πόσοι</span>
      <Segmented<RepPick['mode']>
        small={true}
        value={pk.mode}
        onChange={(mode) => {
          setMode(k, mode);
          if (mode === 'random') onDraw?.();
        }}
        items={[
          { value: 'all', label: 'Όλοι' },
          { value: 'first', label: 'Οι πρώτοι…' },
          ...(sub ? [] : [{ value: 'random' as const, label: 'Τυχαίοι…' }]),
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
    </div>
  );
}

/** The choices of a draw: the same number from every room, fair turn, not those of the last days. */
export function randomOpts({ pk, set, soldiers }: StepPickModel) {
  return (
    <div className="repick__draw">
      {soldiers && (
        <Switch checked={!!pk.even} onChange={(even) => set({ even })} label="Ίδιος αριθμός από κάθε θάλαμο">
          Ίδιος αριθμός από κάθε θάλαμο
        </Switch>
      )}
      <Switch
        checked={!!pk.fair}
        onChange={(fair) => set({ fair })}
        label="Πρώτα όσοι βγήκαν λιγότερες φορές"
        tip="Μετρά πόσες φορές βγήκε ο καθένας σε αυτό το έντυπο. Η μέτρηση ξεκινά από την αρχή με τη Νέα ΕΣΣΟ."
      >
        Πρώτα όσοι βγήκαν λιγότερες φορές σε αυτό το έντυπο
      </Switch>
      <div className="repick__gap">
        <Switch
          checked={!!pk.gap}
          onChange={(on) => set({ gap: on ? 1 : undefined })}
          label="Όχι όσοι βγήκαν τις τελευταίες μέρες"
          tip="Όσοι βγήκαν σε αυτό το έντυπο τις τελευταίες μέρες δεν μπαίνουν στην κλήρωση."
        >
          Όχι όσοι βγήκαν τις τελευταίες
        </Switch>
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
      <p className="note">
        Η κλήρωση φαίνεται δεξιά, στο «Ποιοι μπαίνουν»: εκεί αλλάζεις έναν, τον βγάζεις, βάζεις όποιον θέλεις ή την
        τραβάς ξανά. Αυτοί ακριβώς βγαίνουν με το «Αποθήκευση και Βγάλε». Τις επόμενες φορές, από το «Βγάλε…» της
        λίστας, γίνεται νέα κλήρωση και τη βλέπεις πριν βγει.
      </p>
    </div>
  );
}

// «Πάντα μέσα» and «Ποτέ σε αυτό το έντυπο»
function alwaysPart({ pk, set }: StepPickModel) {
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="p-always">
          {'Πάντα μέσα '}
          <small className="muted">(ό,τι κι αν λένε οι όροι)</small>
        </label>
        <PersonPicker
          id="p-always"
          multiple={true}
          value={pk.always || []}
          onChange={(always: number[]) => set({ always, never: (pk.never || []).filter((x) => !always.includes(x)) })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="p-never">
          Ποτέ σε αυτό το έντυπο
        </label>
        <PersonPicker
          id="p-never"
          multiple={true}
          value={pk.never || []}
          onChange={(never: number[]) => set({ never, always: (pk.always || []).filter((x) => !never.includes(x)) })}
        />
      </div>
    </div>
  );
}

/** «Περισσότερες επιλογές»: the order, «Πάντα μέσα» / «Ποτέ», another group of conditions, only what started on the day. */
export function morePart(k: StepPickModel) {
  const { r, upd, bsrc, people, multi, copyG, state, soldiers } = k;
  const mine = r.kind === 'blank' ? [] : fieldsFor(state, soldiers ? 'p' : 'c');
  const ownSort = mine.find((f) => OWN_KEY + f.id === r.sortBy);
  return (
    <details className="repick__more">
      <summary>
        <b>Περισσότερες επιλογές</b>
        <small className="muted">{moreWords(r, ownSort?.name) || 'σειρά, πάντα μέσα, ποτέ μέσα'}</small>
      </summary>
      <div className="stack">
        <div className="rep-opts">
          <span className="field__label">Σειρά στο έντυπο</span>
          <Segmented
            small={true}
            value={ownSort ? ('' as RepSort) : r.sort}
            onChange={(sort) => upd({ sort, sortBy: undefined })}
            items={bsrc ? sortsOf(r.kind).filter((x) => x.value !== 'pick') : sortsOf(r.kind)}
          />
          {mine.length > 0 && (
            <Select
              className="ui-select"
              aria-label="Σειρά με δικό μου πεδίο"
              value={ownSort ? r.sortBy : ''}
              onChange={(e) => upd(e.target.value ? { sort: 'name', sortBy: e.target.value } : { sortBy: undefined })}
            >
              <option value="">Δικό μου πεδίο…</option>
              {mine.map((f) => (
                <option key={f.id} value={OWN_KEY + f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          )}
        </div>
        {people && alwaysPart(k)}
        {people && !multi && (
          <div>
            <button type="button" className="rep-addg" onClick={() => copyG(0)}>
              + Ή άλλη ομάδα όρων
            </button>
            <small className="muted">Με δεύτερη ομάδα μπαίνει όποιος περνά τη μία ή την άλλη.</small>
          </div>
        )}
        {people && stNewBox(k)}
      </div>
    </details>
  );
}
