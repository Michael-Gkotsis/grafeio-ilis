// Step 1 «Λειτουργία»: training centre or unit (`settings.mode`).
//
// Purpose: `StepMode`, the two boxes of mockup A1. The step is not asked when the soldiers are closed.
// Does NOT: ask for the third box «Λειτουργεί και ως Κέντρο» (it comes with the ΕΣΣΟ wizard, PB.4).
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A1.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { WizardModel } from '../model/useWizard';
import { Tile } from './Tile';

/** The training centre or unit question. */
export function StepMode({ m }: { m: WizardModel }) {
  return (
    <div className="fs-step">
      <p className="fs-help">Όλα αλλάζουν και αργότερα από τις Ρυθμίσεις.</p>
      <div className="fs-tiles fs-tiles--2">
        <Tile
          title="Κέντρο εκπαίδευσης (ΚΕΝ)"
          help="Μία ΕΣΣΟ τη φορά. Όταν έρχεται η επόμενη σειρά, ξεκινάς «Νέα ΕΣΣΟ» και η τωρινή πάει στο αρχείο."
          on={m.d.mode === 'centre'}
          onPick={() => m.set({ mode: 'centre' })}
        />
        <Tile
          title="Μονάδα (συνεχής ροή)"
          help="Σταθερή δύναμη με στρατιώτες από πολλές ΕΣΣΟ. Μπαίνουν και βγαίνουν όποτε χρειαστεί: μετάθεση, απόσπαση, απόλυση."
          on={m.d.mode === 'unit'}
          onPick={() => m.set({ mode: 'unit' })}
        />
      </div>
      <p className="fs-help">Η αλλαγή δεν σβήνει τίποτα· γυρνάς πίσω όποτε θέλεις.</p>
    </div>
  );
}
