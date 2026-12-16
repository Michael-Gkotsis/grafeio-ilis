// Step 5 «Επικεφαλίδες»: «Όπως σήμερα» or «Δική μου επικεφαλίδα» with the designer and three live small papers.
//
// Purpose: `StepHeads`: the two choices; with «Δική μου» the designer of the settings (three boxes, pieces, the panel of the
//   piece, «Πού μπαίνει») and the papers ΗΚΑΙ/ΗΚΑΛ, ΦΡΟΥΡΑ, Ημερήσια Διαταγή that change at each press.
// Does NOT: save. The header goes into the command `firstSetup` at «Τέλος» (model/plan.ts, model/headDraft.ts).
// Owner layer: renderer/features/first-start. Why: PB.1a (the choice), PB.1b (the designer and the papers), mockup A5.
// Covering test: test/pb1-first-start-ui.test.ts.
import { useZonesEdit } from '../../../entities/doc-head';
import { designHead } from '../model/headDraft';
import type { WizardModel } from '../model/useWizard';
import { HeadLive } from './HeadLive';
import { HeadOwn } from './HeadOwn';
import { Tile } from './Tile';

/** The choices, the designer (only for «Δική μου») and the papers. */
export function StepHeads({ m }: { m: WizardModel }) {
  const own = m.d.heads === 'own';
  const edit = useZonesEdit(designHead(m.d), (z) => m.set({ headZ: z }));
  return (
    <div className="fs-step">
      <div className="fs-tiles fs-tiles--2">
        <Tile
          title="Όπως σήμερα"
          help="3 γραμμές πάνω αριστερά"
          on={!own}
          onPick={() => m.set({ heads: 'today' })}
        />
        <Tile
          title="Δική μου επικεφαλίδα"
          help="Κείμενο, εικόνα, τόπος"
          on={own}
          onPick={() => m.set({ heads: 'own' })}
        />
      </div>
      {!own && (
        <p className="fs-note">Τα χαρτιά βγαίνουν με τις 3 γραμμές της μονάδας πάνω αριστερά, όπως πάντα.</p>
      )}
      <div className={own ? 'fs-heads' : undefined}>
        {own && <HeadOwn m={m} edit={edit} />}
        <HeadLive d={m.d} mark={own ? edit.pick : null} />
      </div>
      <p className="fs-help">
        Τα χαρτιά δείχνουν τα στοιχεία των βημάτων 3 και 4. Όσα δεν τσεκάρεις μένουν «Όπως σήμερα».
      </p>
    </div>
  );
}
