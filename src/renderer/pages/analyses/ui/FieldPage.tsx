// The page «Δικό μου πεδίο» (mockup s4): combine numbers with + − × ÷ and %, see the trial, save the field.
//
// Purpose: `FieldPage` has the title, «Άκυρο» and «Αποθήκευση πεδίου» (ONE `saveDef`, inside `<Writable>`), the row «Τα πεδία
//   μου» with «+ Νέο πεδίο», the form at the left and the trial with the checks at the right.
// Does NOT: hold the draft (model/useFieldPage.ts) or run the engine.
// Owner layer: renderer/pages/analyses. Why: opened from step 1 «+ Υπολόγισε κάτι νέο…»; «Άκυρο» and a saved field return to the steps.
// Covering test: test/analyses-own-field-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import type { AnalysisModel } from '../model/useAnalysis';
import { useFieldPage } from '../model/useFieldPage';
import { FieldChecks } from './FieldChecks';
import { FieldForm } from './FieldForm';
import { FieldTrial } from './FieldTrial';

/** The body: one draft, so it is keyed by the field it edits. */
function FieldBody({ m }: { m: AnalysisModel }) {
  const f = useFieldPage(m);
  return (
    <div className="an__main an__field-page">
      <div className="an__field-top">
        <div>
          <h1 className="an__field-title">Δικό μου πεδίο</h1>
          <p className="an__note">
            Συνδύασε στοιχεία με + − × ÷ και %. Χωρίς να γράψεις τύπο: πατάς πεδία και πράξεις.
          </p>
        </div>
        <div className="an__field-actions">
          <Button variant="outline" onClick={m.toSteps}>
            Άκυρο
          </Button>
          <Writable>
            <Button disabled={!!f.why} why={f.why ?? ''} onClick={f.save}>
              Αποθήκευση πεδίου
            </Button>
          </Writable>
        </div>
      </div>
      <div className="an__mine">
        <span>Τα πεδία μου:</span>
        {f.fields.map((d) => (
          <button
            key={d.id}
            type="button"
            className={cx('an__mine-chip', d.id === f.id && 'is-on')}
            aria-pressed={d.id === f.id}
            onClick={() => m.toField(d.id)}
          >
            {d.name}
          </button>
        ))}
        <button type="button" className="an__mine-new" onClick={() => m.toField(null)}>
          + Νέο πεδίο
        </button>
      </div>
      <div className="an__field-grid">
        <FieldForm f={f} />
        <div className="an__field-side">
          <FieldTrial f={f} />
          <FieldChecks f={f} />
        </div>
      </div>
    </div>
  );
}

/** The page. */
export function FieldPage({ m }: { m: AnalysisModel }) {
  return <FieldBody key={m.fieldId ?? 'new'} m={m} />;
}
