// The «Υπηρεσίες του μήνα με το χέρι» dialog (Υπηρεσίες › Έλεγχος, «✎ Γράψε με το χέρι…»; Ctrl+K).
// Purpose: `DutyHandDialog`: the month, the name search, the grid (one HandRow per person) and the buttons.
// Does NOT: hold the draft or save (model/useDutyHand.ts) or decide the value of a cell (model/handView.ts).
// Owner layer: renderer/pages/guard. Why: port of main #420 (@decision Michael 27/11) in the rewrite design: the
//   shared Dialog, Select and Button, BEM classes in dutyHand.css. The user writes the TOTAL of the month per duty; the
//   grey «εφ. N» is what the app already has with a date.
// Covering test: test/duty-hand.test.ts.
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Select } from '../../../shared/ui';
import { useDutyHand, type DutyHand } from '../model/useDutyHand';
import { handGrid, HandRow } from './HandRow';
import { monthName, softLabel } from '../model/handView';

/** Props of {@link DutyHandDialog}. */
export interface DutyHandDialogProps {
  /** The month shown first ('YYYY-MM'). */
  ym: string;
  onClose: () => void;
}

// Month, name search and how many rows and duties.
function bar(H: DutyHand) {
  return (
    <div className="hand-dlg__bar">
      <Select
        className="ui-input hand-dlg__month"
        aria-label="Μήνας"
        disabled={H.dirty}
        data-tip={H.dirty ? 'Αποθήκευσε ή πάτα «Άκυρο» πριν αλλάξεις μήνα' : undefined}
        value={H.ym}
        onChange={(e) => H.onMonth(e.target.value)}
      >
        {H.months.map((m) => (
          <option key={m} value={m}>
            {monthName(m)}
          </option>
        ))}
      </Select>
      <input
        ref={H.search}
        type="search"
        className="ui-input hand-dlg__search"
        aria-label="Αναζήτηση ονόματος"
        placeholder="Γράψε επώνυμο…"
        value={H.q}
        onChange={(e) => H.setQ(e.target.value)}
      />
      <span className="hand-dlg__count">
        {H.shown.length} άτομα · {H.active.length} ενεργές υπηρεσίες
      </span>
    </div>
  );
}

/** The grid of the month totals written by hand. */
export function DutyHandDialog({ ym, onClose }: DutyHandDialogProps) {
  const H = useDutyHand(ym, onClose);
  const { cadre } = dutyShows(useStore().state.settings);
  const footer = (
    <>
      <Button
        variant="outline"
        className="hand-dlg__zero"
        onClick={H.zero}
        data-tip="Βγάζει ό,τι έχει γραφτεί με το χέρι αυτόν τον μήνα (ό,τι έχει η εφαρμογή μένει). Χρειάζεται «Αποθήκευση»."
      >
        Μηδένισε τον μήνα
      </Button>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button onClick={H.save}>Αποθήκευση</Button>
    </>
  );
  return (
    <Dialog size="xl" title="Υπηρεσίες του μήνα με το χέρι" dirty={H.dirty} onClose={onClose} footer={footer}>
      {bar(H)}
      <p className="note hand-dlg__note">
        Γράψε το σύνολο του μήνα για κάθε υπηρεσία, όχι πόσες θες να προστεθούν. Ο γκρι αριθμός «εφ.» είναι όσες έχει ήδη
        η εφαρμογή με ημερομηνία και μετρούν μέσα στο σύνολο. Παράδειγμα: έχει «εφ. 1» και θες 4 στον μήνα, γράψε 4 (όχι 3).
        Όλα τα άτομα είναι σε έναν πίνακα: γράψε και πάτα Tab για το επόμενο κουτί, και μετά μία φορά «Αποθήκευση». Όσες
        γράψει η εφαρμογή μετά την αποθήκευση προστίθενται.
      </p>
      <div className="hand" key={H.ym + ':' + H.gen}>
        <div className="hand__head" style={handGrid(H.cols.length)}>
          <span>Ονοματεπώνυμο</span>
          {H.cols.map((c) => (
            <span key={c.key} data-tip={c.label}>
              {softLabel(c.label)}
            </span>
          ))}
          <span>Από αυτές ΣΚ/αργία</span>
          <span>
            <span data-tip="Όλες οι υπηρεσίες του μήνα μαζί: ό,τι έχει η εφαρμογή με ημερομηνία και ό,τι έγραψες. Το «ΣΚ/αργία» δεν προστίθεται, είναι μέρος τους.">
              Σύνολο μήνα
            </span>
          </span>
        </div>
        {H.shown.map((r, i) => (
          <HandRow key={r.p.id} r={r} ri={i} cols={H.cols} draft={H.draft} onEdit={H.onEdit} noCadre={!cadre} />
        ))}
      </div>
      <p className="note hand-dlg__keys">
        Enter ή ↓ κάτω · Tab ή → δεξιά · ↑ ← πίσω · γράψε ψηφίο για να αλλάξει η τιμή · Del = 0. Οι αριθμοί μετρούν στη
        σειρά δικαιοσύνης και στα όρια· δεν αλλάζει κανένα Excel.
      </p>
    </Dialog>
  );
}
