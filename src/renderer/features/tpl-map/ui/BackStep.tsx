// The «Πίσω όψη» step: the sections of the back side of the unit's form and the format of a line.
//
// Purpose: `BackStep` shows which sections (Εγγραφές, Διαγραφές, Αιτήσεις…) the engine found by their words, lets the user
//   accept a proposal, and picks the numbering, the date and the line format with a sample.
// Does NOT: save anything (the dialog saves the choices) or write to the file.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). A section the form does not have is reported and
//   never written elsewhere.
// Covering test: test/tpl-map-screen.test.ts.
import { formatOf, sampleLine, type BackFormat, type BackView } from '../../../../core/excel-in/backForm';
import type { Choices, ModelRes } from '../../../../core/excel-in/tplMap';
import { HK } from '../../../../core/model/unit';
import { Alert, Badge, Button, Select } from '../../../shared/ui';

const NUM_OPTS: [BackFormat['num'], string][] = [
  ['arabic', '1. 2. 3.'],
  ['greek', 'α. β. γ. … στ. ζ.'],
];
const DATE_OPTS: [BackFormat['date'], string][] = [
  ['hk', '15 ΟΚΤ 26'],
  ['slash', '15/10/26'],
  ['slash4', '15/10/2026'],
];
const LINE_OPTS: [BackFormat['line'], string][] = [
  ['app', 'Όπως τη γράφει η εφαρμογή σήμερα'],
  ['person', 'Βαθμός (Όπλο) Επώνυμο Όνομα (ΣΑ :αριθμός) : πρόταση'],
];
const BLOCKS: [string, string][] = [
  ['vehicles', 'Κατάσταση οχημάτων'],
  ['organs', 'Όργανα υπηρεσίας'],
  ['meal', 'Συσσίτιο οπλιτών'],
  ['arms', 'Οπλισμός (σταθερό κείμενο)'],
];
const SECTION_NAME: Record<string, string> = {
  enroll: 'Εγγραφές',
  delete: 'Διαγραφές',
  leaves: 'Άδειες',
  punish: 'Ποινές',
  requests: 'Αιτήσεις',
  misc: 'Λοιπά',
};

/** Props of `BackStep`. */
export interface BackStepProps {
  model: ModelRes;
  ch: Choices;
  setBack: (patch: Partial<BackFormat>) => void;
  accept: (key: string) => void;
}

/** One pick of the line format (numbering, date or line). */
function FormatSelect<V extends string>({
  label,
  value,
  opts,
  set,
}: {
  label: string;
  value: V;
  opts: [V, string][];
  set: (v: V) => void;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the Select inside is the control
    <label className="tm__fmt">
      <span>{label}</span>
      <Select className="ui-input" aria-label={label} value={value} onChange={(e) => set(e.target.value as V)}>
        {opts.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </Select>
    </label>
  );
}

/** What the form says about one section and where its lines go. */
function sectionNote(x: BackView['sections'][number], ok: boolean): string {
  if (!ok) return 'Δεν γράφεται μέχρι να το επιβεβαιώσεις';
  if (x.layout === 'right') return 'γράφεται στο κελί δίπλα στην ετικέτα';
  return x.rows ? 'γράφεται στις ' + x.rows + ' γραμμές από κάτω' : 'δεν έχει ελεύθερες γραμμές: δεν γράφεται';
}

/** The sections found on the back sheet, with the buttons that accept a proposal. */
function SectionsCard({ b, acc, accept }: { b: BackView; acc: string[]; accept: (key: string) => void }) {
  return (
    <section className="ui-card tm__half">
      <div className="ui-card__head">
        <h2>Οι ενότητες του φύλλου «{b.sheet}»</h2>
      </div>
      <ul className="tm__list tm__list--flat">
        {b.sections.map((x) => {
          const ok = x.state === 'sure' || acc.includes(x.key);
          return (
            <li key={x.ref + x.id}>
              <div className="tm__sec">
                <span className="tm__list-name">
                  <b>{x.name}</b> · «{x.text}» στο κελί {x.ref}
                </span>
                <Badge tone={ok ? 'ok' : 'warn'}>{ok ? 'Σίγουρο' : 'Πρόταση'}</Badge>
                {!ok && (
                  <span className="tm__sec-btn">
                    <Button size="sm" onClick={() => accept(x.key)}>
                      Σωστό
                    </Button>
                  </span>
                )}
                <small className="tm__sec-note">{sectionNote(x, ok)}</small>
                {x.comment && (
                  <small className="tm__hint" title="Σχόλιο του εντύπου">
                    Σχόλιο του εντύπου: «{x.comment}». Είναι υπόδειξη, δεν αλλάζει τον τρόπο που γράφει η εφαρμογή.
                  </small>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {b.decision > 0 && (
        <p className="note tm__legend">Οι στήλες ΕΙΣΗΓΗΣΗ / ΑΠΟΦΑΣΗ και το «ΕΛΑΒΑ ΓΝΩΣΗ» δεν γράφονται ποτέ.</p>
      )}
      {b.missing.length > 0 && (
        <Alert tone="info">
          <span>
            Το έντυπο δεν έχει ενότητα: {b.missing.map((id) => SECTION_NAME[id]).join(', ')}. Ό,τι ανήκει εκεί δεν
            γράφεται αλλού, και η εφαρμογή σου το λέει όταν βγάζεις {HK()}.
          </span>
        </Alert>
      )}
    </section>
  );
}

/** The step. */
export function BackStep({ model, ch, setBack, accept }: BackStepProps) {
  const b = model.back;
  const f = formatOf(ch.back);
  return (
    <div className="tm">
      {!b ? (
        <Alert tone="warn">
          <span>
            Δεν βρέθηκε πίσω όψη με ενότητες (Εγγραφές, Διαγραφές, Αιτήσεις…) στο αρχείο. Οι γραμμές της πίσω όψης δεν
            γράφονται και η εφαρμογή σου το λέει κάθε φορά.
          </span>
        </Alert>
      ) : (
        <div className="tm__cols">
          <SectionsCard b={b} acc={ch.back?.accepted || []} accept={accept} />
          <section className="ui-card tm__half">
            <div className="ui-card__head">
              <h2>Στην αριστερή στήλη και στο τέλος</h2>
            </div>
            <div className="ui-card__body">
              <ul className="tm__issues">
                {BLOCKS.map(([k, t]) => (
                  <li key={k}>
                    {t}: {b.blocks[k as keyof BackView['blocks']] ? 'βρέθηκε' : 'δεν βρέθηκε'}
                  </li>
                ))}
                <li>
                  Σελίδα συνέχειας:{' '}
                  {b.continuation
                    ? '«' + b.continuation + '» (αντίγραφό της μπαίνει μετά την πίσω όψη όταν δεν χωράνε οι γραμμές)'
                    : 'δεν υπάρχει· ό,τι δεν χωράει αναφέρεται και δεν γράφεται'}
                </li>
              </ul>
            </div>
          </section>
        </div>
      )}
      <section className="ui-card">
        <div className="ui-card__head">
          <h2>Μορφή της γραμμής</h2>
        </div>
        <div className="ui-card__body">
          <div className="tm__fmts">
            <FormatSelect label="Αρίθμηση" value={f.num} opts={NUM_OPTS} set={(v) => setBack({ num: v })} />
            <FormatSelect label="Ημερομηνία" value={f.date} opts={DATE_OPTS} set={(v) => setBack({ date: v })} />
            <FormatSelect label="Γραμμή" value={f.line} opts={LINE_OPTS} set={(v) => setBack({ line: v })} />
          </div>
          <p className="tm__help">Παράδειγμα (φανταστικό πρόσωπο):</p>
          {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the label names the sample for screen readers */}
          <pre className="tm__sample" aria-label="Παράδειγμα γραμμής">
            {sampleLine(f)}
          </pre>
        </div>
      </section>
    </div>
  );
}
