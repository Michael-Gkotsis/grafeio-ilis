// The «Στήλες» step of the roster of another unit: what each column of the master list is.
//
// Purpose: `ColsStep` lists the columns of the table header with what the engine understood (sure, a proposal, unknown);
//   the user confirms or picks the role of each, and says which comes first when the full name is in one cell.
// Does NOT: save anything (the dialog does). A column the user does not pick is never read or written.
// Owner layer: renderer/features/roster-map. Imports shared/ui and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts). The status is information: it does not make a
//   status with dates.
// Covering test: test/roster-unit.test.ts.
import { ROLES, ROLE_LABEL, type ColView } from '../../../../core/excel-in/rosterUnit';
import type { RosterModel } from '../../../../core/excel-in/rosterUnitModel';
import type { RosterProfile } from '../../../../core/model/tplStore';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/rosterNow';

/** Props of `ColsStep`. */
export interface ColsStepProps {
  model: RosterModel;
  ros: RosterProfile;
  setPick(c: ColView, role: string): void;
  setOrder(o: 'last-first' | 'first-last'): void;
}

/** One column: its letter and header, the list of roles, the badge and the button for a proposal. */
function ColRow({ c, setPick }: { c: ColView; setPick: ColsStepProps['setPick'] }) {
  const badge = c.state === 'unknown' ? { tone: TONE.ignored.tone, label: 'Δεν τη διαβάζω' } : TONE[c.state];
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <b>{c.ref}</b> <code className="tm__code">{c.text}</code>
        </span>
        <Select
          className="ui-input"
          aria-label={'Τι είναι η στήλη ' + c.ref}
          value={c.role || ''}
          onChange={(e: ValueEvent) => setPick(c, e.target.value)}
        >
          <option value="">Δεν χρειάζεται (αγνόησέ την)</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      {c.why && (
        <div className="tm__acts" style={{ margin: '0 12px 6px' }}>
          <small className="muted">{c.why}</small>
        </div>
      )}
      {c.state === 'suggest' && c.role && (
        <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
          <Button size="sm" onClick={() => setPick(c, c.role!)}>
            Σωστό: {ROLE_LABEL[c.role]}
          </Button>
        </div>
      )}
    </div>
  );
}

/** The step. */
export function ColsStep({ model, ros, setPick, setOrder }: ColsStepProps) {
  const hasName = model.cols.some((c) => c.role === 'name');
  return (
    <div className="tm">
      <div className="tm__sum">
        <Badge tone="ok">{model.read?.counts.people ?? 0} άτομα στον κατάλογο</Badge>
        {model.read?.counts.vacant ? <Badge tone="info">{model.read.counts.vacant} θέσεις χωρίς όνομα</Badge> : null}
      </div>
      <p className="tm__help">
        Πες τι είναι κάθε στήλη. Η κατάσταση είναι πληροφορία (δεν γίνεται κατάσταση με ημερομηνίες). Στήλες που δεν
        διαλέγεις δεν διαβάζονται και δεν γράφονται ποτέ.
      </p>
      <section className="ui-card">
        <div className="tm__wgrid tm__wgrid--head">
          <span>Στήλη του αρχείου</span>
          <span>Τι είναι</span>
          <span />
        </div>
        {model.cols.map((c) => (
          <ColRow key={c.c} c={c} setPick={setPick} />
        ))}
      </section>
      {hasName && (
        <section className="ui-card">
          <div className="ui-card__body">
            <b>Ονοματεπώνυμο σε ένα κελί: ποιο είναι πρώτο;</b>
            <div className="tm__acts">
              <label className="tm__check">
                <input
                  type="radio"
                  name="ord"
                  checked={ros.order === 'last-first'}
                  onChange={() => setOrder('last-first')}
                />{' '}
                Πρώτα το επώνυμο
              </label>
              <label className="tm__check">
                <input
                  type="radio"
                  name="ord"
                  checked={ros.order === 'first-last'}
                  onChange={() => setOrder('first-last')}
                />{' '}
                Πρώτα το όνομα
              </label>
            </div>
          </div>
        </section>
      )}
      {model.issues.map((t) => (
        <Alert key={t} tone="warn">
          <span>{t}</span>
        </Alert>
      ))}
    </div>
  );
}
