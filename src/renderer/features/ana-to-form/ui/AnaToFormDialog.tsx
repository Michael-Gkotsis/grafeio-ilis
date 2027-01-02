// «Βάλ' το σε έντυπο…»: the question of where the table of an analysis goes and for which days.
//
// Purpose: `AnaToFormDialog` lists «Σε νέο έντυπο» and the own forms of the app that can take a table, says why the others are not
//   there, asks the name and «Για ποιες μέρες στο χαρτί» (days counted from the day of the paper), puts the table in with ONE saved
//   change (one undo) and opens the form page on that form (it opens on «Έλεγχος»: the picture of the paper shows the real numbers).
// Does NOT: make the numbers (they come when the paper is made) or decide who can take a table (core/reports/anaForm.ts).
// Owner layer: renderer/features/ana-to-form. Why: L25.8a (Michael 15/12): the table of an analysis becomes a paper only in a form
//   where the user adds it; no other paper changes.
// Covering test: test/analytics-paper-screen.test.ts.
import { dmy } from '../../../../core/lib/dates';
import { ANA_NAME_MAX, type AnaTable } from '../../../../core/analytics/anaTable';
import { Alert, Button, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { skipText } from '../model/anaWords';
import { useToForm } from '../model/useToForm';

/** Props of `AnaToFormDialog`. */
export interface AnaToFormDialogProps {
  /** The table to put in (its period is the start of the choice). */
  ana: AnaTable;
  /** The heads of its columns, as the page shows them. */
  heads: string[];
  onClose: () => void;
  /** A line the page adds («Στο έντυπο μπαίνει ο πίνακας, όχι το γράφημα.»). */
  note?: string;
}

// the two buttons at the bottom
function Foot({ busy, save, onClose }: { busy: boolean; save: () => Promise<void> | void; onClose: () => void }) {
  return (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button data-autofocus="" disabled={busy} why="Περίμενε να τελειώσει η αποθήκευση" onClick={() => void save()}>
        Βάλ' το στο έντυπο
      </Button>
    </>
  );
}

// which offices a table of offices counts
function ScopeNote({ what }: { what: AnaTable['what'] }) {
  if (what.t !== 'offices') return null;
  return (
    <p className="a2f__note">
      {what.scope === 'ALL' ? 'Μετράνε όλα τα γραφεία.' : 'Μετράει ένα γραφείο και τα κάτω του.'}
    </p>
  );
}

/** The dialog. */
export function AnaToFormDialog({ ana, heads, onClose, note }: AnaToFormDialogProps) {
  const m = useToForm(ana, heads, onClose);
  const { to, setTo, span } = m;
  const skip = skipText(m.targets);
  return (
    <Dialog
      title="Βάλ' το σε έντυπο"
      description="Ο πίνακας μπαίνει στο έντυπο και βγαίνει κάθε φορά με τους αριθμούς της μέρας του εντύπου."
      onClose={onClose}
      dirty={false}
      footer={<Foot busy={m.busy} save={m.save} onClose={onClose} />}
    >
      <div className="a2f">
        <b className="a2f__head">Πού θα μπει</b>
        <label className="a2f__row">
          <input type="radio" name="a2f-to" checked={to.t === 'new'} onChange={() => setTo({ t: 'new' })} /> Σε νέο
          έντυπο
        </label>
        {m.targets.forms.map((f) => (
          <label className="a2f__row" key={f.id}>
            <input
              type="radio"
              name="a2f-to"
              checked={to.t === 'form' && to.id === f.id}
              onChange={() => setTo({ t: 'form', id: f.id })}
            />{' '}
            Στο έντυπο «{f.name}»
          </label>
        ))}
        {skip && <p className="a2f__note">{skip}</p>}
        {note && <p className="a2f__note">{note}</p>}
        <ScopeNote what={ana.what} />
        <div className="field">
          <label className="field__label" htmlFor="a2f-name">
            Όνομα του πίνακα
          </label>
          <input
            id="a2f-name"
            className="ui-input"
            value={m.name}
            maxLength={ANA_NAME_MAX}
            onChange={(e) => m.setName(e.target.value)}
          />
        </div>
        {m.choices.length > 0 && (
          <div className="field">
            <label className="field__label" htmlFor="a2f-per">
              Για ποιες μέρες στο χαρτί
            </label>
            <Select
              id="a2f-per"
              className="ui-input"
              value={m.per}
              onChange={(e: ValueEvent) => m.setPer(e.target.value)}
            >
              {m.choices.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
            {span && (
              <span className="field__help">
                {'Αν το έντυπο βγει σήμερα: από ' +
                  dmy(span.from) +
                  ' ως ' +
                  dmy(span.to) +
                  '. Άλλη μέρα, άλλες μέρες.'}
              </span>
            )}
          </div>
        )}
        {m.error && <Alert tone="bad">{m.error}</Alert>}
      </div>
    </Dialog>
  );
}
