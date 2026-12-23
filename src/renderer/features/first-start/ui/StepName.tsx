// Step 4 «Όνομα»: the 3 header lines, the unit in the title, the place and the two signers.
//
// Purpose: `StepName`: the SAME settings fields as «Ρυθμίσεις › Μονάδα και έντυπα» (`unit`, `unitName`, `place`) and
//   `signers`. The signers are optional. The small paper on the right follows the typed values.
// Does NOT: save anything before «Τέλος», or change the cadre counts and the ΗΚΑΙ head of that card.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A4.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { ChangeEvent } from 'react';
import { fnShown } from '../../../shared/lib/functions';
import { shownOf, type FirstDraft } from '../model/draft';
import { paperCode } from '../model/texts';
import type { WizardModel } from '../model/useWizard';
import { HeadPaper } from './HeadPaper';

type Field = 'unitName' | 'place' | 'commander' | 'sergeant';

/** One labelled text box. */
function TextField({
  m,
  name,
  label,
  help,
  hint,
}: {
  m: WizardModel;
  name: Field;
  label: string;
  help?: string;
  hint?: string;
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={'fs-' + name}>
        {label}
      </label>
      <input
        id={'fs-' + name}
        className="ui-input"
        value={m.d[name]}
        placeholder={hint}
        onChange={(e: ChangeEvent<HTMLInputElement>) => m.set({ [name]: e.target.value })}
      />
      {help && <span className="field__help">{help}</span>}
    </div>
  );
}

/** The name goes in the title of the ΗΚΑΙ; with no ΗΚΑΙ it is the name of the unit. */
const nameLabel = (d: FirstDraft): string =>
  fnShown(shownOf(d), 'hkai') ? 'Μονάδα στον τίτλο της ' + paperCode(d.kind) : 'Όνομα της μονάδας';

/** The form and the paper side by side. */
export function StepName({ m }: { m: WizardModel }) {
  const { d } = m;
  const setLine = (i: number, v: string) =>
    m.set({ unit: d.unit.map((x, j) => (j === i ? v : x)) as FirstDraft['unit'] });
  return (
    <div className="fs-step fs-step--wide">
      <div className="fs-form">
        <div className="field">
          <span className="field__label">Κεφαλίδα εντύπων (3 γραμμές)</span>
          {[0, 1, 2].map((i) => (
            <input
              key={i}
              className="ui-input"
              aria-label={'Γραμμή ' + (i + 1)}
              value={d.unit[i]}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setLine(i, e.target.value)}
            />
          ))}
          <span className="field__help">
            Γράφονται πάνω αριστερά σε κάθε χαρτί. Τα γράμματα γίνονται κεφαλαία μόνα τους.
          </span>
        </div>
        <TextField m={m} name="unitName" label={nameLabel(d)} hint="π.χ. 2ου ΛΟΧΟΥ" />
        <TextField m={m} name="place" label="Τόπος (υπογραφές)" help="Πάνω από την ημερομηνία κάθε εγγράφου." />
        <TextField m={m} name="commander" label="Διοικητής (προαιρετικό)" hint="π.χ. ΛΓΟΣ ΑΛΦΑ Α." />
        <TextField m={m} name="sergeant" label="Λοχίας (προαιρετικό)" hint="π.χ. ΕΠΧΙΑΣ ΒΗΤΑ Β." />
        {m.problem && (
          <p className="fs-bad" role="alert">
            {m.problem}
          </p>
        )}
      </div>
      <HeadPaper d={d} />
    </div>
  );
}
