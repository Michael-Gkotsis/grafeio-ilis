// Έντυπα › form page: the signatures of a form (Michael, 22/10: «να βάζεις και να βγάζεις όποια υπογραφή θέλεις»):
// none, the common ones (Ρυθμίσεις › Υπογραφές › Έντυπα, or those an uploaded template has), or its own
// (`Report.sigs`). In «Φτιάξ' το εδώ», «Καμία» also means no signature row in the template (`none` / `setNone`); with
// an uploaded file it is an empty list that removes those the file has.
// Purpose: `RepSigs`, `SignerFields`.
// Does NOT: write the signatures (main) or edit one (features/sigs-edit `SigEditor`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/report-sigs-none.test.ts, test/report-sigs-fix.test.ts, test/rep-page.test.ts.
import { useState } from 'react';
import type { Report } from '../../../../shared/reports';
import { sigsSaved, sigsText } from '../../../../shared/sigs';
import { SigEditor } from '../../../features/sigs-edit';
import { useStore } from '../../../shared/model';
import { Button, GoLink, Segmented } from '../../../shared/ui';
import type { Signers } from '../model/pageState';
import { RepHeadRow } from './RepHeadRow';

// the link is built here, above every note (test/ux-names.test.ts reads the order of the source text)
const sigsLink = () => (
  <GoLink view="templates" params={{ tab: 'sigs' }}>
    Ρυθμίσεις › Χαρτιά › Υπογραφές
  </GoLink>
);

/** Props of `SignerFields`: the two names under the signatures; `both` shows the commander too. */
export interface SignerFieldsProps {
  signers: Signers;
  setSigners: (s: Signers) => void;
  both?: boolean;
}

/** The fields «Όνομα λοχία κάτω από την υπογραφή» and «Όνομα Διοικητή» (common to every form). */
export function SignerFields({ signers, setSigners, both }: SignerFieldsProps) {
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="sg-s">
          Όνομα λοχία κάτω από την υπογραφή
        </label>
        <input
          id="sg-s"
          className="ui-input"
          placeholder="π.χ. ΕΠΟΠ ΛΧΙΑΣ ΠΑΠΑΔΟΠΟΥΛΟΣ"
          value={signers.sergeant}
          onChange={(e) => setSigners({ ...signers, sergeant: e.target.value })}
        />
      </div>
      {both && (
        <div className="field">
          <label className="field__label" htmlFor="sg-c">
            Όνομα Διοικητή
          </label>
          <input
            id="sg-c"
            className="ui-input"
            placeholder="π.χ. ΙΛΧΟΣ (ΤΘ) ΓΕΩΡΓΙΟΥ"
            value={signers.commander}
            onChange={(e) => setSigners({ ...signers, commander: e.target.value })}
          />
        </div>
      )}
      <p className="field__help" style={{ width: '100%', margin: 0 }}>
        Κοινά για όλα τα έντυπα. Κενό: μένει χώρος να υπογράψει.
      </p>
    </div>
  );
}

type SigMode = 'none' | 'base' | 'own';

// The link is built before the hint that uses it: test/ux-names.test.ts reads the source text and wants a GoLink,
// never plain «Ρυθμίσεις › …».

/** Props of `RepSigs`. */
export interface RepSigsProps {
  r: Report;
  upd: (p: Partial<Report>) => void;
  /** «Φτιάξ' το εδώ»: the template has no signature row. */
  none?: boolean;
  setNone?: (none: boolean) => void;
  /** The form is a file of the user. */
  upload?: boolean;
  /** Opens «Θέσεις στο χαρτί…». */
  onLayout?: () => void;
  /** Only the signatures: the header of the form is drawn by the caller («Η σελίδα» of a form the app makes). */
  bare?: boolean;
}

/** The signatures of the form: the switch «Καμία / Από τις Ρυθμίσεις / Δικές του», the header and the editor. */
export function RepSigs({ r, upd, none, setNone, upload, onLayout, bare }: RepSigsProps) {
  const { state } = useStore();
  const base = sigsSaved(state.settings, 'reports');
  const [mode, setMode] = useState<SigMode>(() => (r.sigs ? (r.sigs.length ? 'own' : 'none') : none ? 'none' : 'base'));
  const to = (m: SigMode) => {
    setMode(m);
    setNone?.(m === 'none');
    upd({
      sigs:
        m === 'own' ? (r.sigs?.length ? r.sigs : base.map((x) => ({ ...x }))) : m === 'none' && upload ? [] : undefined,
    });
  };
  return (
    <div className="stack" style={{ gap: '8px' }}>
      <div className="rep-opts">
        {!bare && <span className="field__label">Υπογραφές</span>}
        <Segmented
          small={true}
          label={bare ? 'Ποιες υπογραφές έχει το έντυπο' : undefined}
          value={mode}
          onChange={to}
          items={[
            { value: 'none', label: 'Καμία' },
            { value: 'base', label: upload ? 'Όπως το πρότυπο' : 'Από τις Ρυθμίσεις' },
            { value: 'own', label: 'Δικές του' },
          ]}
        />
        {onLayout && (
          <Button
            size="sm"
            variant="outline"
            onClick={onLayout}
            data-tip="Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί. Ισχύει και στο Excel και στην εκτύπωση."
          >
            Θέσεις στο χαρτί…{(r.layout && Object.keys(r.layout).length) || r.images?.length ? ' •' : ''}
          </Button>
        )}
      </div>
      {!bare && <RepHeadRow r={r} upd={upd} st={state.settings} />}
      {mode === 'base' && (
        <p className="note" style={{ margin: 0 }}>
          {upload ? (
            <>
              {'Όσες έχει το πρότυπο. Σε κελί με {ΥΠΟΓΡΑΦΕΣ} μπαίνουν οι κοινές: '}
              <b>{sigsText(base)}</b>.
            </>
          ) : (
            <>
              {'Μπαίνουν από αριστερά προς τα δεξιά: '}
              <b>{sigsText(base)}</b>.
            </>
          )}
          {' Οι κοινές αλλάζουν στις '}
          {sigsLink()}
          {' (Έντυπα).'}
        </p>
      )}
      {mode === 'own' && (
        <>
          <p className="note" style={{ margin: 0 }}>
            Μόνο για αυτό το έντυπο, από αριστερά προς τα δεξιά.
            {upload
              ? ' Μπαίνουν στη θέση των υπογραφών του προτύπου (ή στο {ΥΠΟΓΡΑΦΕΣ}), αλλιώς κάτω από τον πίνακα.'
              : ''}
            {' Τις μετακινείς στο χαρτί με «Θέσεις στο χαρτί…».'}
          </p>
          <SigEditor value={r.sigs || []} onChange={(v) => upd({ sigs: v })} id="rep-sg" />
        </>
      )}
    </div>
  );
}
