// The two dialogs of the auto-fill: the preview before it is applied, and the question before the automatic duties are cleared.
// Purpose: `DutyFillDialog` shows how many duties will go in, who gets «+1» and which places stay empty;
//   `DutyClearDialog` asks before the duties put automatically are removed.
// Does NOT: write anything itself (it calls `onApply` / `onClear`) or choose people.
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts FillDialog, #345, 17/11).
// Covering test: test/cadre-duty-fill.test.ts.
import { MONTHS, dm, type ISODate } from '../../../../shared/dates';
import { monthLabel } from '../../../../shared/cadrePlan';
import { dutyCfgOf, nameOf, serviceOf, type AutoFillResult } from '../../../../shared/cadreDuty';
import { seatService } from '../../../../core/cadre/dutyPlaces';
import { cadreOnlyOf } from '../../../../core/duty/cadreOnly';
import { needNames } from '../../../../core/duty/needRule';
import type { BlockNeed } from '../../../../core/model/duty';
import type { AppState } from '../../../../core/model/state';
import { postBy } from '../../../../shared/rules';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, Why } from '../../../shared/ui';

/** Props of `DutyFillDialog`. */
export interface DutyFillDialogProps {
  fill: AutoFillResult;
  ym: string;
  onClose: () => void;
  onApply: () => void;
}

/** The empty places, grouped by service. */
function emptyByService(fill: AutoFillResult): [string, ISODate[]][] {
  const by = new Map<string, ISODate[]>();
  for (const e of fill.empty) {
    const l = by.get(e.svc);
    if (l) l.push(e.date);
    else by.set(e.svc, [e.date]);
  }
  return [...by];
}

/** « (ζητά Δίπλωμα: Γ)» after a service or post that stays empty because of a «Αυστηρά» rule; `''` without one. */
const asks = (s: AppState, need: BlockNeed | undefined): string =>
  need && !need.loose ? ' (ζητά ' + needNames(s, need) + ')' : '';

/** Who goes in without what is asked: one line for each person and reason, with his days. */
function LooseNote({ fill }: { fill: AutoFillResult }) {
  const { state } = useStore();
  if (!fill.loose) return null;
  const names = new Map(state.cadreList.map((c) => [c.id, c]));
  const by = new Map<string, { cid: string; text: string; days: ISODate[] }>();
  for (const x of fill.loose) {
    const key = x.cid + '|' + x.text;
    const line = by.get(key);
    if (line) line.days.push(x.date);
    else by.set(key, { cid: x.cid, text: x.text, days: [x.date] });
  }
  return (
    <Alert tone="warn">
      <span>
        <b>Μπαίνουν χωρίς αυτό που ζητά η υπηρεσία:</b>
        {[...by].map(([key, x]) => (
          <span key={key} style={{ display: 'block' }}>
            {nameOf(names.get(x.cid))} {x.days.map((d) => dm(d)).join(', ')}: {x.text}
          </span>
        ))}
      </span>
    </Alert>
  );
}

/**
 * The posts of the «Μόνο στελέχη» services of the form (Michael 24/11): they go in together with the schedule and count
 * together. What went in, who got «+1» and which posts stay empty.
 */
function SeatNotes({ fill }: { fill: AutoFillResult }) {
  const { state } = useStore();
  const names = new Map(state.cadreList.map((c) => [c.id, c]));
  const seats = fill.seats || [];
  const extra = fill.seatExtra || [];
  const empty = fill.seatEmpty || [];
  const label = (k: string) => postBy(state, k)?.label || k;
  const need = (k: string) => {
    const co = cadreOnlyOf(state.settings).get(k);
    return co && seatService(dutyCfgOf(state.settings), co).need;
  };
  const by = new Map<string, ISODate[]>();
  for (const e of empty) by.set(e.k, [...(by.get(e.k) || []), e.date]);
  return (
    <>
      {seats.length > 0 && (
        <p className="note" style={{ margin: '0 0 8px' }}>
          Από αυτές {seats.length} στις υπηρεσίες «Μόνο στελέχη» του εντύπου (
          {[...new Set(seats.map((x) => label(x.k)))].join(', ')}).
        </p>
      )}
      {extra.length > 0 && (
        <Alert tone="warn">
          <span>
            <b>«+1» στις θέσεις του εντύπου:</b>{' '}
            {extra.map((e) => nameOf(names.get(e.cid)) + ' ' + dm(e.date)).join(', ')}
          </span>
        </Alert>
      )}
      {empty.length > 0 && (
        <Alert tone="warn">
          <span>
            <b>Θα μείνουν κενές {empty.length} θέσεις του εντύπου:</b>
            {[...by].map(([k, ds]) => (
              <span key={k} style={{ display: 'block' }}>
                {label(k)}
                {asks(state, need(k))}: {ds.map((d) => dm(d)).join(', ')}
              </span>
            ))}
          </span>
        </Alert>
      )}
    </>
  );
}

/** The preview of the auto-fill. */
export function DutyFillDialog({ fill, ym, onClose, onApply }: DutyFillDialogProps) {
  const { state } = useStore();
  const cfg = dutyCfgOf(state.settings);
  const names = new Map(state.cadreList.map((c) => [c.id, c]));
  const seats = fill.seats || [];
  const total = fill.add.length + seats.length;
  const people = new Set([...fill.add, ...seats].map((x) => x.cid)).size;
  const none = !total && 'Δεν υπάρχει τίποτα να μπει';
  return (
    <Dialog
      title={'Συμπλήρωσε αυτόματα · ' + monthLabel(ym)}
      onClose={onClose}
      footer={
        <>
          <Why text={none} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!total} why="Δεν υπάρχει τίποτα να μπει" onClick={onApply}>
            Εφαρμογή
          </Button>
        </>
      }
    >
      <p style={{ margin: '0 0 8px' }}>
        <b>{total}</b> {total === 1 ? 'υπηρεσία θα μπει' : 'υπηρεσίες θα μπουν'} σε {people}{' '}
        {people === 1 ? 'στέλεχος' : 'στελέχη'}. Ό,τι υπάρχει ήδη μένει όπως είναι. Αναιρείται με ένα κλικ.
      </p>
      <SeatNotes fill={fill} />
      {fill.extra.length > 0 && (
        <Alert tone="warn">
          <span>
            <b>«+1» (πάνω από το όριο, μέσα στο έξτρα):</b>{' '}
            {fill.extra.map((e) => nameOf(names.get(e.cid)) + ' ' + dm(e.date)).join(', ')}
          </span>
        </Alert>
      )}
      <LooseNote fill={fill} />
      {fill.empty.length > 0 ? (
        <Alert tone="warn">
          <span>
            <b>Θα μείνουν κενές {fill.empty.length}:</b> δεν υπάρχει κανείς που να μπορεί (άδεια, περιορισμός, ανάπαυση
            ή όριο).
            {emptyByService(fill).map(([id, ds]) => (
              <span key={id} style={{ display: 'block' }}>
                {serviceOf(cfg, id)?.svc.name || id}
                {asks(state, serviceOf(cfg, id)?.svc.need)}: {ds.map((d) => dm(d)).join(', ')}
              </span>
            ))}
          </span>
        </Alert>
      ) : (
        <Alert tone="ok">
          <span>Όλες οι κενές υπηρεσίες του μήνα γεμίζουν.</span>
        </Alert>
      )}
      <p className="note" style={{ margin: '8px 0 0' }}>
        Σειρά: όποιος έχει κάνει λιγότερες τον μήνα (μαζί με τις θέσεις στρατιωτών), σε ΣΚ/αργίες όποιος έκανε λιγότερες
        τους τελευταίους 3 μήνες, μετά όποιος έχει να κάνει περισσότερο καιρό. Αν δεν φτάνουν, μπαίνει «+1» ως το έξτρα.
      </p>
    </Dialog>
  );
}

/** Props of `DutyClearDialog`. */
export interface DutyClearDialogProps {
  ids: string[];
  ym: string;
  onClose: () => void;
  onClear: () => void;
}

/** The question before the automatic duties of the month are removed (only those; the ones by hand stay). */
export function DutyClearDialog({ ids, ym, onClose, onClear }: DutyClearDialogProps) {
  // «τον Ιανουάριο»: the month name without the final ς
  const month = MONTHS[+ym.slice(5, 7) - 1].replace(/ς$/, '');
  return (
    <Dialog
      title="Σβήσιμο αυτόματων υπηρεσιών"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={onClear}>
            Σβήσε {ids.length}
          </Button>
        </>
      }
    >
      <p>
        Θα σβηστούν {ids.length} υπηρεσίες που μπήκαν αυτόματα τον {month}. Όσες έβαλες ή άλλαξες με το χέρι μένουν.
        Μπορείς να το αναιρέσεις.
      </p>
    </Dialog>
  );
}
