// The «Στήλες» step of the duty check of another unit: what each column before the days is.
//
// Purpose: `ColsStep` lists the columns before the day columns with the role the engine found (name, Α/Α, post…) and
//   lets the user change it; the columns after the days are named as ignored.
// Does NOT: save a choice (the dialog does) or read a file.
// Owner layer: renderer/features/duty-map. Imports shared/ui and core only.
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts). Total columns, leaves and formulas are never read or
//   written.
// Covering test: test/duty-unit-grid.test.ts.
import { ROLES, ROLE_LABEL, type DutyModel, type Role } from '../../../../core/excel-in/dutyGrid';
import { colLetter } from '../../../../core/excel-in/cellText';
import { Badge, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/dutyNow';

/** Props of `ColsStep`. */
export interface ColsStepProps {
  model: DutyModel;
  picks: Record<number, Role | ''>;
  setPick: (c: number, r: string) => void;
}

/** The step. */
export function ColsStep({ model, picks, setPick }: ColsStepProps) {
  const g = model.grid as NonNullable<DutyModel['grid']>;
  const left = model.cols.filter((c) => c.c < g.d1);
  const after = model.cols.filter((c) => c.c > g.d1);
  return (
    <div className="tm">
      <div className="tm__sum">
        <Badge tone="ok">
          {g.days} μέρες (στήλες {colLetter(g.d1)}–{colLetter(g.dayCols[g.dayCols.length - 1])})
        </Badge>
        <Badge tone="ok">{g.rows.length} γραμμές ατόμων</Badge>
        {model.month ? (
          <Badge tone="info">μήνας {model.month}</Badge>
        ) : (
          <Badge tone="warn">ο μήνας δεν γράφεται στον τίτλο</Badge>
        )}
      </div>
      <p className="tm__help">
        Πες ποια στήλη είναι το όνομα, ποια ο Α/Α κ.λπ. Οι στήλες μετά τις μέρες (σύνολα, άδειες, τύποι) δεν διαβάζονται
        και δεν γράφονται ποτέ.
      </p>
      <section className="ui-card">
        <div className="tm__wgrid tm__wgrid--head">
          <span>Στήλη του αρχείου</span>
          <span>Τι είναι</span>
          <span />
        </div>
        {left.map((c) => {
          const now: Role | '' = c.c in picks ? picks[c.c] : c.role || '';
          const st = c.c in picks ? 'mine' : c.role ? (c.sure ? 'sure' : 'suggest') : 'unknown';
          const badge = st === 'unknown' ? { ...TONE.ignored, label: 'Δεν τη διαβάζω' } : TONE[st];
          return (
            <div key={c.c} className="tm__word">
              <div className="tm__wgrid">
                <span>
                  <b>{c.ref}</b> <code className="tm__code">{c.text}</code>
                </span>
                <Select
                  className="ui-input"
                  aria-label={'Τι είναι η στήλη ' + c.ref}
                  value={now}
                  onChange={(e: ValueEvent) => setPick(c.c, e.target.value)}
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
            </div>
          );
        })}
      </section>
      {after.length > 0 && (
        <p className="tm__help">Αγνοούνται (μετά τις μέρες): {after.map((c) => c.ref + ' ' + c.text).join(' · ')}</p>
      )}
    </div>
  );
}
