// «Έντυπα: το Excel της μονάδας και ο φάκελος» (Ρυθμίσεις): for each form its own template, folder and month box.
// Purpose: `FormsCard` (shown inside «Αρχεία Excel»); a form row is a plain function.
// Does NOT: hold state (model/useForms.ts) or edit a template (FormDialog.tsx).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); the markup, keys and
//   text nodes are exactly what the htm version rendered.
// Covering test: test/screens-settings-guide.test.ts, test/screens-dialogs-forms.test.ts.
import type { ChangeEvent } from 'react';
import type { FormOut } from '../../../../../shared/api';
import type { FormKind } from '../../../../../shared/sources';
import { Badge, Button, Card, MoreMenu, type MoreRow, type MoreSection } from '../../../../shared/ui';
import { base } from '../../../../widgets/sources-alert';
import { defaultBinding, defaultText, formRowId } from '../../model/formsView';
import { formList } from '../../model/sourcesView';
import { useForms } from '../../model/useForms';
import { ListMapDialog } from '../../../../features/list-map';
import { CellMapDialog, HkMapDialog } from '../../../../features/cell-map';
import { TplMapDialog } from '../../../../features/tpl-map';
import { FormDialog } from './FormDialog';
import { FolderAsk } from './FolderAsk';
import { GeneralRow } from './GeneralRow';
import { fnShown } from '../../../../shared/lib/functions';
import { paperShown } from '../../../../shared/lib/sectionRules';
import { monthDir } from '../../model/essoView';

type FormsModel = ReturnType<typeof useForms>;
type FormBinding = NonNullable<FormsModel['forms'][FormKind]>;

const MAP_FORMS: FormKind[] = ['froura', 'frouraSpen', 'hkai', 'outs'];

/** The rare buttons of a form row («Περισσότερα»): the older windows and «Προεπιλογή» (the folder stays). */
function moreSections(m: FormsModel, f: FormKind, label: string, b: FormBinding): MoreSection[] {
  const { save, editTpl, setMapDlg, setListDlg } = m;
  const list = f === 'froura' || f === 'frouraSpen' || f === 'outs';
  const rows: MoreRow[] = [
    ...(f !== 'check' && (b.file || f === 'hkai' || f === 'outs')
      ? [{ key: 'sheets', label: f === 'hkai' ? 'Κελιά…' : 'Φύλλα…', onClick: () => editTpl(f) }]
      : []),
    ...(f === 'hkai' && b.file
      ? [
          {
            key: 'where',
            label: 'Πού γράφει η εφαρμογή σε αυτό το Excel…',
            tip: 'Πες στην εφαρμογή τι σημαίνει κάθε στήλη και γραμμή του εντύπου της μονάδας',
            onClick: () => setMapDlg({ form: f, file: b.file, sheet: b.sheet }),
          },
        ]
      : []),
    ...(list && b.file
      ? [
          {
            key: 'where',
            label: 'Πού γράφει η εφαρμογή σε αυτό το Excel…',
            tip:
              f === 'outs'
                ? 'Πες στην εφαρμογή ποιες είναι οι λίστες εξοδούχων και αδειούχων του αρχείου της μονάδας'
                : 'Πες στην εφαρμογή ποια θέση της εφαρμογής είναι κάθε θέση της λίστας του αρχείου της μονάδας',
            onClick: () => setListDlg({ form: f, file: b.file, sheet: b.sheet }),
          },
        ]
      : []),
    ...(b.file || b.dir
      ? [
          {
            key: 'default',
            label: 'Προεπιλογή',
            tip: 'Το έντυπο της εφαρμογής. Ο φάκελος που διάλεξες μένει.',
            onClick: () => save(f, defaultBinding(b), defaultText(label, !!defaultBinding(b))),
          },
        ]
      : []),
  ];
  return rows.length ? [{ key: 'more', rows }] : [];
}

/** One form: its template and folder, the files it made, the buttons and the month-subfolder box. */
function formActions(m: FormsModel, f: FormKind, label: string, b: FormBinding) {
  const { pickTpl, pickDir, setCellDlg } = m;
  const sections = moreSections(m, f, label, b);
  return (
    <div className="srcrow__act">
      {MAP_FORMS.includes(f) && b.file && (
        <Button
          size="sm"
          variant="default"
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
      {f !== 'check' && (
        <Button size="sm" variant="outline" onClick={() => pickTpl(f)}>
          Το Excel της μονάδας…
        </Button>
      )}
      <Button size="sm" variant="ghost" data-folder-btn="" onClick={() => pickDir(f)}>
        Φάκελος…
      </Button>
      {sections.length > 0 && <MoreMenu small sections={sections} name={'Περισσότερα: ' + label} />}
    </div>
  );
}

function formRow(m: FormsModel, outs: FormOut[], f: FormKind, label: string) {
  const { state, boot, forms, printFile, save } = m;
  const b = forms[f] || {};
  const out = outs.filter((o) => o.form === f);
  return (
    <li key={f} id={formRowId(f)} className="srcrow">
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
            {o.error
              ? o.error
              : o.pending
                ? 'περιμένει (ανοιχτό στο Excel)'
                : o.stale
                  ? 'παλιό: ' + o.stale
                  : 'ενημερωμένο ' + o.at}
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
  const { ask, answerAsk } = m;
  const list = formList(state.settings).filter(([f]) => paperShown(state.settings, f));
  if (!list.length) return null;
  return (
    <Card title="Έντυπα: το Excel της μονάδας και ο φάκελος">
      <p className="note" style={{ marginTop: 0 }}>
        Κάθε έντυπο μπορεί να βγαίνει από το Excel της μονάδας σου (αρχείο και φύλλο) σε δικό του φάκελο. Ό,τι έχει ήδη
        βγει για σήμερα ή επόμενη μέρα <b>ενημερώνεται μόνο του</b> όταν αλλάξεις κάτι στην εφαρμογή.
      </p>
      {fnShown(state.settings, 'guard') && (
        <GeneralRow openMap={(form, file) => setCellDlg({ form, file })} pickOwn={(form) => void m.pickTpl(form)} />
      )}
      <ul className="srclist">{list.map(([f, label]) => formRow(m, outs, f, label))}</ul>
      {ask && <FolderAsk papers={ask.papers} onAnswer={answerAsk} />}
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
