// Step 5 «Έλεγχος» of the wizard «Νέα ΗΚΑΙ»: the check of today's numbers, the header, the signatures.
//
// Purpose: `StepCheck` (mockup C17): the lines of `hkCheckLines` (the sentence «Κάθε άτομο της μέρας μετρά μία φορά: 112 από 112»
//   and a note for every state with people that has no column), «Επικεφαλίδα» (the new paper follows the header of the other
//   papers), «Υπογραφές» (who signs: Ρυθμίσεις › Υπογραφές › Έντυπα, read only) and the problem that stops the save.
// Does NOT: save (the footer does) or change the header or the signatures.
// Owner layer: renderer/pages/hkai. Why: PC.6d2. The table with the numbers is the picture at the right of the window.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { hkCheckLines } from '../../../../../core/reports/hkResolve';
import { sigsSaved, sigsText } from '../../../../../shared/sigs';
import { useStore } from '../../../../shared/model';
import { NextStep } from '../../../../shared/ui';
import { NEW_STEPS } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';

/** The step. */
export function StepCheck({ m }: { m: NewHk }) {
  const { state } = useStore();
  const c = hkCheckLines(m.grid);
  const signers = sigsText(sigsSaved(state.settings, 'reports'));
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
      <div className="hknew__group">
        <b>Επικεφαλίδα</b>
        <p className="hknew__help">Όπως τα άλλα έντυπα.</p>
      </div>
      <div className="hknew__group">
        <b>Υπογραφές</b>
        <p className="hknew__help">{signers || 'Καμία υπογραφή'}. Αλλάζουν στις Ρυθμίσεις › Υπογραφές › Έντυπα.</p>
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
