// «Έντυπα: το Excel της μονάδας και ο φάκελος» (Ρυθμίσεις): for each form its own template, folder and month box.
// Purpose: `FormsCard` (shown inside «Αρχεία Excel»); a form row is a plain function.
// Does NOT: hold state (model/useForms.ts) or edit a template (FormDialog.tsx).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); the markup, keys and
//   text nodes are exactly what the htm version rendered.
// Covering test: test/screens-settings-guide.test.ts, test/screens-dialogs-forms.test.ts.
import type { ChangeEvent } from 'react';
import type { FormOut } from '../../../../../shared/api';
import type { FormKind } from '../../../../../shared/sources';
import { Badge, Button, Card } from '../../../../shared/ui';
import { base } from '../../../../widgets/sources-alert';
import { formList } from '../../model/sourcesView';
import { useForms } from '../../model/useForms';
import { ListMapDialog } from '../../../../features/list-map';
import { CellMapDialog, HkMapDialog } from '../../../../features/cell-map';
import { TplMapDialog } from '../../../../features/tpl-map';
import { FormDialog } from './FormDialog';
import { monthDir } from '../../model/essoView';

type FormsModel = ReturnType<typeof useForms>;
type FormBinding = NonNullable<FormsModel['forms'][FormKind]>;

/** One form: its template and folder, the files it made, the buttons and the month-subfolder box. */
function formActions(m: FormsModel, f: FormKind, label: string, b: FormBinding) {
  const { save, pickTpl, editTpl, pickDir, setMapDlg, setListDlg, setCellDlg } = m;
  return (
    <div className="srcrow__act">
      {f !== 'check' && (
        <Button size="sm" variant="outline" onClick={() => pickTpl(f)}>
          Το Excel της μονάδας…
        </Button>
      )}
      {f !== 'check' && (b.file || f === 'hkai' || f === 'outs') && (
        <Button size="sm" variant="ghost" onClick={() => editTpl(f)}>
          {f === 'hkai' ? 'Κελιά…' : 'Φύλλα…'}
        </Button>
      )}
      {f === 'hkai' && b.file && (
        <Button
          size="sm"
          variant="ghost"
          data-tip="Πες στην εφαρμογή τι σημαίνει κάθε στήλη και γραμμή του εντύπου της μονάδας"
          onClick={() => setMapDlg({ form: f, file: b.file, sheet: b.sheet })}
        >
          Πού γράφει η εφαρμογή σε αυτό το Excel…
        </Button>
      )}
      {(f === 'froura' || f === 'frouraSpen' || f === 'outs') && b.file && (
        <Button
          size="sm"
          variant="ghost"
          data-tip={
            f === 'outs'
              ? 'Πες στην εφαρμογή ποιες είναι οι λίστες εξοδούχων και αδειούχων του αρχείου της μονάδας'
              : 'Πες στην εφαρμογή ποια θέση της εφαρμογής είναι κάθε θέση της λίστας του αρχείου της μονάδας'
          }
          onClick={() => setListDlg({ form: f, file: b.file, sheet: b.sheet })}
        >
          Πού γράφει η εφαρμογή σε αυτό το Excel…
        </Button>
      )}
      {(f === 'froura' || f === 'frouraSpen' || f === 'hkai' || f === 'outs') && b.file && (
        <Button
          size="sm"
          variant="ghost"
          data-tip={
            'Δείξε πάνω στην εικόνα του φύλλου ' +
            (f === 'hkai'
              ? 'τι σημαίνει κάθε επικεφαλίδα του πίνακα'
              : f === 'outs'
                ? 'πού είναι η λίστα εξοδούχων και παραμενόντων και τι γράφει κάθε στήλη'
                : 'τι γράφει η εφαρμογή σε κάθε κελί') +
            '. Για έντυπο άλλης μονάδας με όποια διάταξη.'
          }
          onClick={() => setCellDlg({ form: f, file: b.file })}
        >
          Χάρτης…
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => pickDir(f)}>
        Φάκελος…
      </Button>
      {(b.file || b.dir) && (
        <Button
          size="sm"
          variant="ghost"
          data-tip="Το έντυπο και ο φάκελος της εφαρμογής"
          onClick={() => save(f, null, label + ': ξανά με το έντυπο και τον φάκελο της εφαρμογής')}
        >
          Προεπιλογή
        </Button>
      )}
    </div>
  );
}

function formRow(m: FormsModel, outs: FormOut[], f: FormKind, label: string) {
  const { state, boot, forms, printFile, save } = m;
  const b = forms[f] || {};
  const out = outs.filter((o) => o.form === f);
  return (
    <li key={f} className="srcrow">
      <div className="srcrow__main">
        <b>{label}</b>
        {b.file && (
          <>
            {' '}
            <Badge tone="info">δικό σου</Badge>
          </>
        )}
        <small>
          {f === 'check' ? (
            'Φτιάχνεται από την εφαρμογή'
          ) : b.file ? (
            <span className="plan__fn" title={b.file}>
              {base(b.file)}
              {b.sheet ? ' › ' + b.sheet : ''}
            </span>
          ) : (
            'Το έντυπο της εφαρμογής'
          )}
          {' · φάκελος: '}
          {b.monthly === false
            ? b.dir || state.settings.outputDir || boot.outputDir
            : monthDir(b.dir || state.settings.outputDir || boot.outputDir)}
        </small>
        {out.map((o) => (
          <small key={o.file} className={o.error ? 'txt-bad' : ''}>
            {base(o.file)}
            {': '}
            {o.error ? o.error : o.pending ? 'περιμένει (ανοιχτό στο Excel)' : o.stale ? 'παλιό: ' + o.stale : 'ενημερωμένο ' + o.at}
            {' · '}
            <Button size="sm" variant="link" onClick={() => printFile(o.file)}>
              Εκτύπωση
            </Button>
          </small>
        ))}
      </div>
      {formActions(m, f, label, b)}
      <label className="srcrow__opt">
        <input
          type="checkbox"
          className="ui-check"
          checked={b.monthly !== false}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            save(
              f,
              { ...b, monthly: e.target.checked },
              e.target.checked ? 'Υποφάκελος ανά μήνα' : 'Χωρίς υποφάκελο ανά μήνα',
            )
          }
        />
        <span>Υποφάκελος ανά μήνα (ΕΕΕΕ-ΜΜ)</span>
      </label>
    </li>
  );
}

/** The card with one row per form and the template dialog. */
export function FormsCard({ outs }: { outs: FormOut[] }) {
  const m = useForms();
  const { state, forms, dlg, setDlg, mapDlg, setMapDlg, listDlg, setListDlg, cellDlg, setCellDlg, saveTemplate } = m;
  return (
    <Card title="Έντυπα: το Excel της μονάδας και ο φάκελος">
      <p className="note" style={{ marginTop: 0 }}>
        Κάθε έντυπο μπορεί να βγαίνει από το Excel της μονάδας σου (αρχείο και φύλλο) σε δικό του φάκελο. Ό,τι έχει ήδη
        βγει για σήμερα ή επόμενη μέρα <b>ενημερώνεται μόνο του</b> όταν αλλάξεις κάτι στην εφαρμογή.
      </p>
      <ul className="srclist">{formList(state.settings).map(([f, label]) => formRow(m, outs, f, label))}</ul>
      {dlg && (
        <FormDialog
          form={dlg.form}
          info={dlg.info}
          current={forms[dlg.form] || {}}
          onClose={() => setDlg(null)}
          onSave={(b) => saveTemplate(dlg.form, b)}
          onMap={(b) => {
            setDlg(null);
            setMapDlg({ form: dlg.form, file: b.file, sheet: b.sheet });
          }}
        />
      )}
      {listDlg && (
        <ListMapDialog
          form={listDlg.form}
          file={listDlg.file}
          sheet={listDlg.sheet}
          onClose={() => setListDlg(null)}
          onSaved={() => setListDlg(null)}
        />
      )}
      {cellDlg &&
        (cellDlg.form === 'hkai' ? (
          <HkMapDialog file={cellDlg.file} onClose={() => setCellDlg(null)} />
        ) : (
          <CellMapDialog form={cellDlg.form} file={cellDlg.file} onClose={() => setCellDlg(null)} />
        ))}
      {mapDlg && (
        <TplMapDialog
          form={mapDlg.form}
          file={mapDlg.file}
          sheet={mapDlg.sheet}
          onClose={() => setMapDlg(null)}
          onSaved={() => setMapDlg(null)}
        />
      )}
    </Card>
  );
}
