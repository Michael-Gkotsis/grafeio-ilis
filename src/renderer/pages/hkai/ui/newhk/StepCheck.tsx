// Step 5 «Έλεγχος» of the wizard «Νέα ΗΚΑΙ»: the check of today's numbers, the header, the signatures.
//
// Purpose: `StepCheck` (mockup C17; PC.6d3 adds «Πίσω σελίδα» and «Χρήση» = `def.back` and `draft.instead`): the lines of `hkCheckLines` (the sentence «Κάθε άτομο της μέρας μετρά μία φορά: 112 από 112»
//   and a note for every state with people that has no column), «Επικεφαλίδα» (the new paper follows the header of the other
//   papers), «Υπογραφές» (who signs: Ρυθμίσεις › Υπογραφές › Έντυπα, read only) and the problem that stops the save.
// Does NOT: save (the footer does) or change the header or the signatures.
// Owner layer: renderer/pages/hkai. Why: PC.6d2. The table with the numbers is the picture at the right of the window.
// Covering test: test/pc6d2-new-hk-ui.test.ts, test/pc6d3-ui.test.ts.
import { hkCheckLines } from '../../../../../core/reports/hkResolve';
import { sigsSaved, sigsTextFor } from '../../../../../shared/sigs';
import { useStore } from '../../../../shared/model';
import { NextStep } from '../../../../shared/ui';
import { HK, hasAppForm } from '../../../../../shared/unit';
import { hasOwnHkFile, NEW_STEPS, setBack } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';

/** The step. */
export function StepCheck({ m }: { m: NewHk }) {
  const { state } = useStore();
  const c = hkCheckLines(m.grid);
  const instead = m.draft.instead;
  const signers = sigsTextFor(state.settings, sigsSaved(state.settings, instead ? 'hkai' : 'reports'));
  const noInstead = hasOwnHkFile(state);
  const word = HK();
  return (
    <div className="hknew__step">
      <NextStep
        tone={c.warn.length ? 'warn' : 'ok'}
        title={c.ok + '.'}
        details={
          c.notes.length > 0 ? (
            <ul className="hknew__notes">
              {c.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : undefined
        }
      />
      {hasAppForm(state.settings) && (
        <Choice
          legend="Πίσω σελίδα"
          pick={m.draft.def.back === 'app'}
          items={[
            [true, 'Όπως η ' + word + ' της εφαρμογής'],
            [false, 'Χωρίς πίσω σελίδα'],
          ]}
          onPick={(v) => m.edit((d) => setBack(d, v))}
        />
      )}
      <Choice
        legend="Χρήση"
        pick={instead}
        items={[
          [false, 'Δεύτερο χαρτί, δίπλα στην ' + word],
          [true, 'Αντί για την ' + word + ' της εφαρμογής'],
        ]}
        off={noInstead ? [true] : []}
        onPick={(v) => m.setDraft((x) => ({ ...x, instead: v }))}
      />
      {noInstead && <p className="hknew__help">Η μονάδα βγάζει την {word} με το δικό της Excel.</p>}
      <div className="hknew__group">
        <b>Επικεφαλίδα</b>
        <p className="hknew__help">{instead ? 'Όπως η ' + word + '.' : 'Όπως τα άλλα έντυπα.'}</p>
      </div>
      <div className="hknew__group">
        <b>Υπογραφές</b>
        <p className="hknew__help">
          {signers || 'Καμία υπογραφή'}. Αλλάζουν στις Ρυθμίσεις › Υπογραφές › {instead ? word : 'Έντυπα'}.
        </p>
      </div>
      {m.all && (
        <NextStep tone="bad" title={m.all.text}>
          Βήμα {m.all.step + 1} · {NEW_STEPS[m.all.step].label}
        </NextStep>
      )}
      {m.error && <NextStep tone="bad" title={m.error} />}
    </div>
  );
}

/** A question with two chips (the same look as the totals step); `off` = the answers that are closed. */
function Choice(p: {
  legend: string;
  pick: boolean;
  items: readonly (readonly [boolean, string])[];
  off?: boolean[];
  onPick: (v: boolean) => void;
}) {
  return (
    <fieldset className="hknew__field">
      <legend className="hknew__label">{p.legend}</legend>
      <div className="hknew__choices">
        {p.items.map(([k, l]) => (
          <button
            key={l}
            type="button"
            className="hknew__chip"
            aria-pressed={p.pick === k}
            disabled={!!p.off?.includes(k)}
            onClick={() => p.onPick(k)}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
