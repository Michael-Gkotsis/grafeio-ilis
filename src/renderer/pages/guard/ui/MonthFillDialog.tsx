// The «Συμπλήρωση μήνα…» dialog (Υπηρεσίες › Θέσεις): pick the days, watch the progress, «Σταμάτα», then the summary.
// Purpose: `MonthFillDialog`: the choice view (three options, own range, how many seats) and the run view (bar, the
//   last days, the summary with the empty seats and the warnings).
// Does NOT: fill or send anything (model/useMonthFill.ts) or decide the days (core/cadre/monthFill.ts).
// Owner layer: renderer/pages/guard. Why: port of main #427 (Michael 1/12) in the rewrite design: BEM classes in
//   monthFill.css, the shared Dialog, Alert, DateField and the update bar.
// Covering test: test/month-fill.test.ts, test/screens-dialogs.test.ts.
import { dayName, dm, dow, MONTHS, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { MONTH_MAX, type MonthKind } from '../../../../core/cadre/monthFill';
import { cx } from '../../../shared/lib/cx';
import { Alert, Button, DateField, Dialog } from '../../../shared/ui';
import { WarnList, labelMap, warnKinds } from '../../../entities/fill-warn';
import { postsOf } from '../../../../shared/rules';
import { plural, useMonthFill, type FillDone, type MonthFill } from '../model/useMonthFill';

/** Props of {@link MonthFillDialog}. */
export interface MonthFillDialogProps {
  onClose: () => void;
  /** After the command: the state before and after and the filled days (for the «Μετρά για 1» question). */
  onDone: (before: AppState, after: AppState, dates: ISODate[]) => void;
}

const span = (r: { from: ISODate; to: ISODate; days: number }) =>
  dow(r.from) + ' ' + dm(r.from) + ' – ' + dow(r.to) + ' ' + dm(r.to) + ' · ' + plural(r.days, 'μέρα', 'μέρες');

// One option of the choice: a radio with a title and a line under it.
function option(F: MonthFill, k: MonthKind, title: string, sub: string) {
  return (
    <label className={cx('month-fill__opt', F.kind === k && 'is-on')}>
      <input type="radio" name="mfk" checked={F.kind === k} onChange={() => F.setKind(k)} />
      <span className="month-fill__txt">
        <b>{title}</b>
        <small>{sub}</small>
      </span>
    </label>
  );
}

// «Από» and «Έως» of the own range; «Έως» never before «Από».
function ownFields(F: MonthFill) {
  const { today, from, to, setFrom, setTo } = F;
  return (
    <div className="month-fill__own">
      <div className="field">
        <label className="field__label" htmlFor="mf-from">
          Από
        </label>
        <DateField
          id="mf-from"
          className="ui-input"
          min={today}
          value={from}
          onChange={(e) => {
            const f = e.target.value;
            if (f) {
              setFrom(f);
              if (to < f) setTo(f);
            }
          }}
        />
        <span className="field__help">{dayName(from, today)}</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="mf-to">
          Έως
        </label>
        <DateField
          id="mf-to"
          className="ui-input"
          min={from}
          value={to}
          onChange={(e) => {
            const t = e.target.value;
            // biome-ignore lint/complexity/useMathMinMax: ISO date strings, not numbers
            if (t) setTo(t < from ? from : t);
          }}
        />
        <span className="field__help">{dayName(to, today)}</span>
      </div>
    </div>
  );
}

// The first view: what to fill.
function pickView(F: MonthFill, onClose: () => void) {
  const { cur, rest, next, seats } = F;
  const nextM = MONTHS[+next.from.slice(5, 7) - 1] + ' ' + next.from.slice(0, 4);
  return (
    <Dialog
      title="Αυτόματη συμπλήρωση πολλών ημερών"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            data-autofocus=""
            disabled={!cur.dates.length || !!cur.error}
            why={cur.error || (cur.dates.length ? '' : 'Δεν υπάρχουν κενές θέσεις σε αυτές τις μέρες')}
            onClick={F.start}
          >
            {cur.dates.length ? 'Συμπλήρωσε ' + plural(cur.dates.length, 'μέρα', 'μέρες') : 'Συμπλήρωση'}
          </Button>
        </>
      }
    >
      <div className="month-fill__opts">
        {option(
          F,
          'rest',
          'Υπόλοιπο του μήνα',
          rest.dates.length ? span(rest) : 'Δεν έμειναν κενές θέσεις ως το τέλος του μήνα',
        )}
        {option(F, 'next', 'Όλος ο επόμενος μήνας (' + nextM + ')', span(next))}
        {option(F, 'own', 'Δικό μου διάστημα', 'από – έως, ως ' + MONTH_MAX + ' μέρες')}
      </div>
      {F.kind === 'own' && ownFields(F)}
      {cur.error ? (
        <p className="note is-warn" role="status">
          {cur.error}
        </p>
      ) : (
        <p className="month-fill__p">
          Γεμίζουν μόνο οι <b>κενές θέσεις</b>: {seats} θέσεις σε {plural(cur.dates.length, 'μέρα', 'μέρες')}. Όσες
          έχεις βάλει με το χέρι μένουν και οι περασμένες μέρες δεν αλλάζουν.
        </p>
      )}
      <p className="month-fill__p">Μία μέρα μετά την άλλη, με όλους τους κανόνες (ανάπαυση, νούμερα, ΣΚ, όρια).</p>
      <Alert tone="warn">
        <span>
          <b>Βάλε πρώτα ό,τι ξέρεις:</b> άδειες, εξόδους, εξαιρέσεις. Άδεια ή έξοδος που μπαίνει μετά βγάζει τον
          στρατιώτη από την υπηρεσία της μέρας και η θέση μένει κενή.
        </span>
      </Alert>
    </Dialog>
  );
}

// The four boxes after the run (or after «Σταμάτα»): days, seats filled, seats left empty, «Χωρίς άλλη επιλογή».
function summaryBoxes(F: MonthFill, n: number, emp: FillDone[], warnN: number) {
  const emptyN = emp.reduce((a, x) => a + x.empty, 0);
  const box = (num: number, label: string, cls?: string) => (
    <div className={cx('month-fill__box', cls)}>
      <b>{num}</b>
      <span>{label}</span>
    </div>
  );
  return (
    <>
      <div className="month-fill__sum">
        {box(F.done.length, 'μέρες')}
        {box(n, 'θέσεις γεμάτες')}
        {box(emptyN, 'κενές')}
        {warnN > 0 && box(warnN, 'χωρίς άλλη επιλογή', 'is-warn')}
      </div>
      {F.stopped && <p className="month-fill__p">Οι υπόλοιπες μέρες έμειναν όπως ήταν.</p>}
      {emp.length > 0 && (
        <p className="note is-warn month-fill__p">
          Κενές θέσεις: {emp.map((x) => dow(x.date) + ' ' + dm(x.date) + ' (' + x.empty + ')').join(', ')}. Κανείς δεν
          επιτρεπόταν εκεί με τους κανόνες.
        </p>
      )}
    </>
  );
}

// «Χωρίς άλλη επιλογή» (forced) and «Γιατί έμειναν κενές» (empty seats): each heading with its count and the lines
// grouped by day (main #561; the split is main's full check of 4/12).
function warnBlock(F: MonthFill, wl: string[], we: string[]) {
  const labels = labelMap(postsOf(F.state.settings));
  return (
    <>
      {wl.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>⚠ Χωρίς άλλη επιλογή {wl.length}</h3>
            <span>Μπήκαν γιατί κανείς άλλος δεν ήταν ελεύθερος</span>
          </div>
          <WarnList items={wl} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
      {we.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>Γιατί έμειναν κενές {we.length}</h3>
            <span>Μόνο αυτοί μπορούσαν να μπουν και ήταν ήδη σε άλλη θέση</span>
          </div>
          <WarnList items={we} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
    </>
  );
}

// The days, newest on top: all of them while it runs only 4; after the run inside a closed «Μέρα προς μέρα (N)».
function dayList(done: FillDone[], running: boolean) {
  const list = (
    <ul className="month-fill__list">
      {[...done]
        .reverse()
        .slice(0, running ? 4 : 400)
        .map((x) => (
          <li key={x.date}>
            <span aria-hidden="true">✓</span> {dow(x.date)} {dm(x.date)}: {plural(x.n, 'θέση', 'θέσεις')}
            {x.empty ? ', ' + plural(x.empty, 'κενή', 'κενές') + ' (κανείς δεν επιτρέπεται)' : ''}
          </li>
        ))}
    </ul>
  );
  if (running) return list;
  return (
    <details className="month-fill__days">
      <summary>Μέρα προς μέρα ({done.length})</summary>
      {list}
    </details>
  );
}

// The second view: the bar while it runs, then the boxes, the warnings and the days.
function runView(F: MonthFill, onClose: () => void) {
  const { done, total, left, stopped, phase } = F;
  const n = done.reduce((a, x) => a + x.n, 0);
  const emp = done.filter((x) => x.empty);
  const { forced: wl, empty: we } = warnKinds(done.flatMap((x) => x.warn.map((w) => dm(x.date) + ' ' + w)));
  const running = phase === 'run';
  const last = done[done.length - 1];
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  const title = running
    ? 'Συμπλήρωση… ' + done.length + ' από ' + total + ' μέρες'
    : stopped
      ? 'Σταμάτησε στις ' + done.length + ' από ' + total + ' μέρες'
      : 'Η συμπλήρωση τελείωσε';
  return (
    <Dialog
      title={title}
      onClose={running ? F.stopNow : onClose}
      closeOnOverlay={false}
      footer={
        running ? (
          <Button variant="outline" data-autofocus="" onClick={F.stopNow}>
            Σταμάτα
          </Button>
        ) : (
          <Button data-autofocus="" onClick={onClose}>
            Κλείσε
          </Button>
        )
      }
    >
      <div className="updbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: pct + '%' }} />
      </div>
      {running ? (
        <p className="month-fill__p">
          {last && (
            <>
              Τώρα:{' '}
              <b>
                {dow(last.date)} {dm(last.date)}
              </b>{' '}
              ·{' '}
            </>
          )}
          {plural(n, 'θέση γεμάτη', 'θέσεις γεμάτες')} ως εδώ
          {left != null
            ? ' · περίπου ' + (left < 1 ? 'λιγότερο από ένα δευτερόλεπτο' : left + ' δευτερόλεπτα') + ' ακόμα'
            : ''}
        </p>
      ) : (
        <>
          {summaryBoxes(F, n, emp, wl.length)}
          {warnBlock(F, wl, we)}
        </>
      )}
      {dayList(done, running)}
      <p className="note month-fill__p">
        {running
          ? 'Με «Σταμάτα» μένουν οι μέρες που γέμισαν. Όλο μαζί αναιρείται με μία αναίρεση.'
          : 'Όλο μαζί αναιρείται με μία αναίρεση.'}
      </p>
    </Dialog>
  );
}

/** «Συμπλήρωση μήνα…»: mounted only while open. */
export function MonthFillDialog({ onClose, onDone }: MonthFillDialogProps) {
  const F = useMonthFill(onDone);
  return F.phase === 'pick' ? pickView(F, onClose) : runView(F, onClose);
}
