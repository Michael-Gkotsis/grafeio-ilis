// The «Φύλλα» step of the weapons file of another unit: which sheets are lists of weapons and of what category.
//
// Purpose: `SheetsStep` lists the sheets of the file with what the engine understood (a list of weapons, a sheet that comes from
//   another sheet with formulas, other); for a list the user also picks the category of the register.
// Does NOT: save anything (the dialog does). The file of the unit is only read; sheets with formulas are never touched.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts).
// Covering test: test/weapon-unit.test.ts.
import { SHEET_ROLE_OPTS } from '../../../../core/excel-in/weaponUnit';
import type { WeaponModel } from '../../../../core/excel-in/weaponUnitPlan';
import { Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/weaponNow';

/** Props of `SheetsStep`. */
export interface SheetsStepProps {
  model: WeaponModel;
  setRole(name: string, role: string): void;
  setCat(name: string, cat: string): void;
}

/** The category row of a sheet of items: the list of categories, the badge and the button for a proposal. */
function CatRow({
  v,
  model,
  setCat,
}: {
  v: WeaponModel['sheets'][number];
  model: WeaponModel;
  setCat: SheetsStepProps['setCat'];
}) {
  const badge = TONE[v.catState] || TONE.unknown;
  return (
    <>
      <div className="tm__wgrid" style={{ margin: '0 12px 8px' }}>
        <span>
          <small className="muted">Κατηγορία του Μητρώου{v.catWhy ? ' · ' + v.catWhy : ''}</small>
        </span>
        <Select
          className="ui-input"
          aria-label={'Κατηγορία του φύλλου ' + v.name}
          value={v.cat}
          onChange={(e: ValueEvent) => setCat(v.name, e.target.value)}
        >
          <option value="">Κάθε τύπος μόνος του</option>
          {model.catOpts.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        <Badge tone={badge.tone}>{v.cat ? badge.label : 'Δεν το ξέρω'}</Badge>
      </div>
      {v.catState === 'suggest' && v.cat && (
        <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
          <Button size="sm" onClick={() => setCat(v.name, v.cat)}>
            Σωστό: {model.catOpts.find((o) => o.value === v.cat)?.label}
          </Button>
        </div>
      )}
    </>
  );
}

/** The step. */
export function SheetsStep({ model, setRole, setCat }: SheetsStepProps) {
  return (
    <div className="tm">
      <p className="tm__help">
        Διάλεξε ποια φύλλα είναι λίστες οπλισμού. Φύλλα που βγαίνουν από άλλο φύλλο με τύπους (π.χ. απόντων / παρόντων)
        δεν διαβάζονται και δεν πειράζονται ποτέ. Το αρχείο σου δεν αλλάζει: η εφαρμογή μόνο το διαβάζει.
      </p>
      <section className="ui-card">
        <div className="tm__wgrid tm__wgrid--head">
          <span>Φύλλο του αρχείου</span>
          <span>Τι είναι</span>
          <span />
        </div>
        {model.sheets.map((v) => (
          <div key={v.name} className="tm__word">
            <div className="tm__wgrid">
              <span>
                <b>{v.name}</b>{' '}
                <small className="muted">
                  {v.items} όπλα · {v.formulas} τύποι{v.hint ? ' · ' + v.hint : ''}
                </small>
              </span>
              <Select
                className="ui-input"
                aria-label={'Τι είναι το φύλλο ' + v.name}
                value={v.role}
                onChange={(e: ValueEvent) => setRole(v.name, e.target.value)}
              >
                {SHEET_ROLE_OPTS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
              <Badge tone={v.role === 'skip' ? 'outline' : v.auto ? 'ok' : 'info'}>
                {v.auto ? 'Από το αρχείο' : 'Το όρισες εσύ'}
              </Badge>
            </div>
            {v.role === 'items' && <CatRow v={v} model={model} setCat={setCat} />}
          </div>
        ))}
      </section>
    </div>
  );
}
