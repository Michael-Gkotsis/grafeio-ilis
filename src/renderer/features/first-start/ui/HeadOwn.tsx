// The designer of step 5 «Δική μου επικεφαλίδα»: the three boxes, the tools, the panel of the piece and «Πού μπαίνει».
//
// Purpose: `HeadOwn` puts together the SAME parts as «Ρυθμίσεις › Επικεφαλίδες εγγράφων» (`HeadPaper`, `ItemPanel`,
//   `useZonesEdit` from entities/doc-head). The new boxes go to the draft (`draft.headZ`), not to the settings.
// Does NOT: save anything (the command `firstSetup` does, at «Τέλος») or draw the three small papers (ui/HeadLive.tsx).
//   A picture picked here is stored at once by the picture IPC (`pickImage`), like in the settings; a wizard that is closed
//   leaves that file unused.
// Owner layer: renderer/features/first-start. Why: PB.1b, mockup A5.
// Covering test: test/pb1-first-start-ui.test.ts.
import { HeadPaper, ItemPanel, type HeadEdit } from '../../../entities/doc-head';
import { Button } from '../../../shared/ui';
import { designHead, toggleForm } from '../model/headDraft';
import type { WizardModel } from '../model/useWizard';
import { HeadWhere } from './HeadWhere';

/** The three «+» buttons that add a piece to the selected box (the first box when none is selected). */
function Tools({ edit }: { edit: HeadEdit }) {
  return (
    <div className="fs-heads__tools">
      <Button size="sm" variant="outline" onClick={() => edit.add({ k: 'text', t: '', al: 'c' }, 'κείμενο')}>
        + κείμενο
      </Button>
      <Button size="sm" variant="outline" onClick={edit.addImg}>
        + εικόνα
      </Button>
      <Button size="sm" variant="outline" onClick={() => edit.add({ k: 'gap' }, 'κενή γραμμή')}>
        + κενή γραμμή
      </Button>
      <span className="fs-help">Σύρε τα κομμάτια από κουτί σε κουτί.</span>
    </div>
  );
}

/** The editor (left side of the step). */
export function HeadOwn({ m, edit }: { m: WizardModel; edit: HeadEdit }) {
  const head = designHead(m.d);
  return (
    <div className="fs-heads__edit">
      <HeadPaper head={head} edit={edit} sample="hkai" place={m.d.place} />
      <Tools edit={edit} />
      <ItemPanel head={head} edit={edit} />
      <HeadWhere d={m.d} onToggle={(f) => m.setD((x) => toggleForm(x, f))} />
    </div>
  );
}
