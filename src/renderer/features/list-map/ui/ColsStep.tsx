// The «Στήλες» step of the lists of another unit: the column of each thing the app writes.
//
// Purpose: `ColsStep` shows, for the service list, the rank and name columns, and for the outs and leaves, the columns of each list; the
//   user picks a letter, or «Καμία».
// Does NOT: hold the choices (`useListMap` does) or write anything.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts). The app finds the columns from the data, not only from the
//   headers (which can sit in another column).
// Covering test: test/unit-lists.test.ts (the model); the dialog is driven by hand.
import type { ListColView, ListModel } from '../../../../core/excel-in/listMap';
import { Badge, Select, type ValueEvent } from '../../../shared/ui';
import { LETTERS, TONE, type Edits } from '../model/listNow';

/** Props of `ColsStep`. */
export interface ColsStepProps {
  model: ListModel;
  e: Edits;
  setCol(k: string, v: number | null): void;
  setName(v: '' | 'short'): void;
  setFit(v: boolean): void;
}

/** One column: its name, the letter list and the badge. */
function ColRow({ c, e, setCol }: { c: ListColView; e: Edits; setCol: ColsStepProps['setCol'] }) {
  const edited = c.key in e.cols;
  const cur = edited ? e.cols[c.key] : c.c;
  const st = edited ? 'mine' : c.c == null ? 'unknown' : c.how;
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <b>{c.label}</b>
          {c.head && c.head !== c.ref ? <small className="muted"> η επικεφαλίδα είναι στη στήλη {c.head}</small> : null}
        </span>
        <Select
          className="ui-input"
          aria-label={'Στήλη για ' + c.label}
          value={cur == null ? '' : String(cur)}
          onChange={(ev: ValueEvent) => setCol(c.key, ev.target.value === '' ? null : Number(ev.target.value))}
        >
          <option value="">Καμία (δεν γράφεται)</option>
          {LETTERS.map((l, i) => (
            <option key={l} value={i}>
              Στήλη {l}
            </option>
          ))}
        </Select>
        <Badge tone={(st === 'unknown' ? TONE.ignored : TONE[st]).tone}>
          {st === 'unknown' ? 'Δεν τη γράφω' : TONE[st].label}
        </Badge>
      </div>
    </div>
  );
}

/** The step. */
export function ColsStep({ model, e, setCol, setName, setFit }: ColsStepProps) {
  const groups: { title: string; cols: ListColView[] }[] = model.svc
    ? [{ title: 'Στήλες της λίστας', cols: model.svc.cols.filter((c) => c.role === 'rank' || c.role === 'name') }]
    : (model.outs?.lists ?? []).map((l) => ({ title: l.title + ' (' + l.ready + ' έτοιμες γραμμές)', cols: l.cols }));
  const read = model.svc?.cols.filter((c) => c.role !== 'rank' && c.role !== 'name') ?? [];
  return (
    <div className="tm">
      <p className="tm__help">
        Η εφαρμογή βρίσκει τις στήλες από αυτά που γράφει το αρχείο, όχι μόνο από τις επικεφαλίδες (που μπορεί να είναι
        μετατοπισμένες). Αν κάποια είναι λάθος, διάλεξε τη σωστή.
      </p>
      <div className="field" style={{ maxWidth: '320px' }}>
        <label className="field__label" htmlFor="lm-name">
          Μορφή ονόματος
        </label>
        <Select
          id="lm-name"
          className="ui-input"
          value={e.name ?? model.name ?? ''}
          onChange={(ev: ValueEvent) => setName(ev.target.value === 'short' ? 'short' : '')}
        >
          <option value="">Ονοματεπώνυμο (όπως τώρα)</option>
          <option value="short">ΕΠΩΝΥΜΟ Α.</option>
        </Select>
      </div>
      {model.svc && (
        <section className="ui-card">
          <div className="ui-card__body">
            <label className="tm__check">
              <input
                type="checkbox"
                checked={e.fit ?? model.fit === true}
                onChange={(ev) => setFit(ev.target.checked)}
              />{' '}
              <b>Οι γραμμές και οι ώρες ακολουθούν την εφαρμογή</b>
            </label>
            <small className="muted">
              Κάθε μπλοκ που έχεις αντιστοιχίσει παίρνει τα Νούμερα × Άτομα της υπηρεσίας (η εφαρμογή προσθέτει ή βγάζει
              γραμμές στο αντίγραφο που βγαίνει) και τις ώρες της, όταν έχεις βάλει δικές της ώρες στην εφαρμογή. Το
              αρχείο σου δεν αλλάζει στον δίσκο.
            </small>
          </div>
        </section>
      )}
      {groups.map((g) => (
        <section className="ui-card" key={g.title}>
          <div className="ui-card__head">
            <h2>{g.title}</h2>
          </div>
          <div className="tm__wgrid tm__wgrid--head">
            <span>Τι γράφεται</span>
            <span>Σε ποια στήλη</span>
            <span />
          </div>
          {g.cols.map((c) => (
            <ColRow key={c.key} c={c} e={e} setCol={setCol} />
          ))}
        </section>
      ))}
      {model.svc && (
        <p className="note">
          Νούμερα, ώρες και βάρδιες ({read.map((c) => c.label + (c.ref ? ' ' + c.ref : '')).join(' · ')}) τα διαβάζει η
          εφαρμογή για να ξέρει ποια γραμμή είναι ποια. Δεν τα γράφει, εκτός αν ανοίξεις την επιλογή «ακολουθούν την
          εφαρμογή» παραπάνω.
        </p>
      )}
    </div>
  );
}
