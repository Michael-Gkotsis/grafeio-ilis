// Step 5 «Επικεφαλίδες»: «Όπως σήμερα» or «Δική μου επικεφαλίδα».
//
// Purpose: `StepHeads`: in PB.1a the choice is only remembered; after «Τέλος» «Δική μου» leads first to «Επικεφαλίδες εγγράφων».
// Does NOT: draw the three live papers or the designer (the next PR, PB.1b). It says so on the step.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A5.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { WizardModel } from '../model/useWizard';
import { Tile } from './Tile';

/** The two choices and the note. */
export function StepHeads({ m }: { m: WizardModel }) {
  return (
    <div className="fs-step">
      <div className="fs-tiles fs-tiles--2">
        <Tile
          title="Όπως σήμερα"
          help="3 γραμμές πάνω αριστερά"
          on={m.d.heads === 'today'}
          onPick={() => m.set({ heads: 'today' })}
        />
        <Tile
          title="Δική μου επικεφαλίδα"
          help="Κείμενο, εικόνα, τόπος"
          on={m.d.heads === 'own'}
          onPick={() => m.set({ heads: 'own' })}
        />
      </div>
      <p className="fs-note">
        {m.d.heads === 'own'
          ? 'Την επικεφαλίδα τη φτιάχνεις μόλις τελειώσει ο οδηγός, στις «Επικεφαλίδες εγγράφων». Εκεί θα δεις και τα χαρτιά να αλλάζουν. Το πρώτο άνοιγμα θα σου δείξει πρώτο αυτόν τον σύνδεσμο.'
          : 'Τα χαρτιά βγαίνουν με τις 3 γραμμές της μονάδας πάνω αριστερά, όπως πάντα.'}
      </p>
      <p className="fs-help">
        Η ζωντανή εικόνα των τριών χαρτιών και ο σχεδιαστής μέσα στον οδηγό έρχονται σε επόμενη έκδοση.
      </p>
    </div>
  );
}
