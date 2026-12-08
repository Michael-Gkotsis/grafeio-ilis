// The «Στήλες» step of the weapons file of another unit: what each column of the lists is.
//
// Purpose: `ColsStep` lists the columns of the headers with what the engine understood (sure, a proposal, unknown); the
//   user confirms or picks the role of each. A column the user does not pick is not read.
// Does NOT: save anything (the dialog does) or change the file. The barrels of the machine guns go to the fields of the category.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts).
// Covering test: test/weapon-unit.test.ts.
import { WROLES, WROLE_LABEL, type WColView } from '../../../../core/excel-in/weaponUnit';
import type { WeaponModel } from '../../../../core/excel-in/weaponUnitPlan';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/weaponNow';

/** Props of `ColsStep`. */
export interface ColsStepProps {
  model: WeaponModel;
  setPick(c: WColView, role: string): void;
}

/** One column: its header, the list of roles, the badge and the button for a proposal. */
function ColRow({ c, setPick }: { c: WColView; setPick: ColsStepProps['setPick'] }) {
  const badge = c.state === 'unknown' ? { tone: TONE.ignored.tone, label: 'Δεν τη διαβάζω' } : TONE[c.state];
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <code className="tm__code">{c.text}</code>{' '}
          <small className="muted">
            {c.sheets} {c.sheets === 1 ? 'φύλλο' : 'φύλλα'}
          </small>
        </span>
        <Select
          className="ui-input"
          aria-label={'Τι είναι η στήλη ' + c.text}
          value={c.role || ''}
          onChange={(e: ValueEvent) => setPick(c, e.target.value)}
        >
          <option value="">Δεν χρειάζεται (αγνόησέ την)</option>
          {WROLES.map((r) => (
            <option key={r} value={r}>
              {WROLE_LABEL[r]}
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
            Σωστό: {WROLE_LABEL[c.role]}
          </Button>
        </div>
      )}
    </div>
  );
}

/** The step. */
export function ColsStep({ model, setPick }: ColsStepProps) {
  return (
    <div className="tm">
      <p className="tm__help">
        Πες τι είναι κάθε στήλη. Στήλες που δεν διαλέγεις δεν διαβάζονται. Οι κάνες των πολυβόλων μπαίνουν στα πεδία
        «Αριθμός κάνης» και «Εφεδρική κάνη» της κατηγορίας.
      </p>
      <section className="ui-card">
        <div className="tm__wgrid tm__wgrid--head">
          <span>Στήλη του αρχείου</span>
          <span>Τι είναι</span>
          <span />
        </div>
        {model.cols.map((c) => (
          <ColRow key={c.key} c={c} setPick={setPick} />
        ))}
      </section>
      {model.issues.map((t) => (
        <Alert key={t} tone="warn">
          <span>{t}</span>
        </Alert>
      ))}
    </div>
  );
}
