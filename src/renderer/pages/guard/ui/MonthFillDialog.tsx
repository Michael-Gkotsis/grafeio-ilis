// The «Συμπλήρωσε τον μήνα…» dialog (Υπηρεσίες › Θέσεις): pick the days, watch the progress, «Σταμάτα», then the summary.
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
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Button, DateField, Dialog, NextStep } from '../../../shared/ui';
import { freshLine } from '../../../../core/duty/noDutyYet';
import { WarnList, labelMap, warnSplit } from '../../../entities/fill-warn';
import { postsOf } from '../../../../shared/rules';
import { fillHolidays } from '../model/fillHolidays';
import { plural, useMonthFill, type FillDone, type MonthFill } from '../model/useMonthFill';

/** Props of {@link MonthFillDialog}. */
export interface MonthFillDialogProps {
  onClose: () => void;
  /** After the command: the state before and after and the filled days (for the «Μετρά για 1» question). */
  onDone: (before: AppState, after: AppState, dates: ISODate[]) => void;
  /** Opens «Κανόνες» at the rule «Οι νέοι στη δύναμη ξεκινούν από τον μέσο όρο» (the link of the result). */
  onRules?: () => void;
}

// P-104 a: the same number as the button: the days that have empty seats, not every day of the range
const span = (r: { from: ISODate; to: ISODate; dates: ISODate[] }, tail = ' με κενές θέσεις') =>
  dow(r.from) +
  ' ' +
  dm(r.from) +
  ' – ' +
  dow(r.to) +
  ' ' +
  dm(r.to) +
  ' · ' +
  plural(r.dates.length, 'μέρα', 'μέρες') +
  tail;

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

// What to write down before the fill: only the things whose page is open.
function beforeText({ leave, outs }: { leave: boolean; outs: boolean }) {
  const list = [
    leave ? 'Άδειες' : '',
    outs ? (leave ? 'εξόδους' : 'Εξόδους') : '',
    leave || outs ? 'εξαιρέσεις' : 'Εξαιρέσεις',
  ]
    .filter(Boolean)
    .join(', ');
  const late = [leave ? 'Άδεια' : '', outs ? (leave ? 'έξοδος' : 'Έξοδος') : ''].filter(Boolean).join(' ή ');
  if (!late) return list + '.';
  return (
    list + '. ' + late + ' που μπαίνει μετά βγάζει τον στρατιώτη από την υπηρεσία της μέρας και η θέση μένει κενή.'
  );
}

// The first view: what to fill.
function pickView(F: MonthFill, onClose: () => void) {
  const { cur, rest, next, seats } = F;
  const nextM = MONTHS[+next.from.slice(5, 7) - 1] + ' ' + next.from.slice(0, 4);
  return (
    <Dialog
      title="Ποιες μέρες να γεμίσει η εφαρμογή;"
      description="Γεμίζει μόνο τις κενές θέσεις, μία μέρα μετά την άλλη, με όλους τους κανόνες (ανάπαυση, νούμερα, ΣΚ, όρια)."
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
          'Το υπόλοιπο του μήνα',
          rest.dates.length ? span(rest) : 'Δεν έμειναν κενές θέσεις ως το τέλος του μήνα',
        )}
        {option(F, 'next', 'Όλος ο επόμενος μήνας (' + nextM + ')', span(next))}
        {option(F, 'own', 'Δικό μου διάστημα', 'από – έως, ως ' + MONTH_MAX + ' μέρες')}
      </div>
      {F.kind === 'own' && ownFields(F)}
      {F.fr.rooms && (
        <div className="month-fill__rooms">
          <Button
            variant="outline"
            size="sm"
            onClick={F.fr.open}
            data-tip="Γεμίζει όλες τις μέρες μόνο από τους θαλάμους που θα διαλέξεις"
          >
            Μόνο από θαλάμους…{F.fr.tag}
          </Button>
        </div>
      )}
      {F.fr.dialog}
      {cur.error ? (
        <p className="note is-warn" role="status">
          {cur.error}
        </p>
      ) : (
        <NextStep
          tone="info"
          title={'Θα γεμίσουν ' + seats + ' κενές θέσεις σε ' + plural(cur.dates.length, 'μέρα', 'μέρες')}
        >
          Όσες έχεις βάλει με το χέρι μένουν και οι περασμένες μέρες δεν αλλάζουν.
        </NextStep>
      )}
      <NextStep tone="warn" title="Πριν ξεκινήσεις, βάλε ό,τι ξέρεις">
        {beforeText(dutyShows(F.state.settings))}
      </NextStep>
    </Dialog>
  );
}

// The three boxes after the run (or after «Σταμάτα»): days full, days with empty seats, «Χωρίς άλλη επιλογή».
function summaryBoxes(F: MonthFill, emp: FillDone[], warnN: number, weaponN: number, onRules?: () => void) {
  const box = (num: number, label: string, cls?: string) => (
    <div className={cx('month-fill__box', cls)}>
      <b>{num}</b>
      <span>{label}</span>
    </div>
  );
  return (
    <>
      <div className="month-fill__sum">
        {box(F.done.length - emp.length, 'μέρες γεμάτες')}
        {box(emp.length, 'μέρες με κενές θέσεις', emp.length ? 'is-warn' : undefined)}
        {box(warnN, 'χωρίς άλλη επιλογή', warnN ? 'is-warn' : undefined)}
        {weaponN > 0 && box(weaponN, 'χωρίς αριθμό όπλου', 'is-warn')}
      </div>
      {F.fresh.n > 0 && (
        <p className="note is-warn month-fill__p">
          {freshLine(F.fresh)}.{' '}
          {onRules && (
            <button type="button" className="linkish" onClick={onRules}>
              Κανόνας «Οι νέοι στη δύναμη ξεκινούν από τον μέσο όρο»
            </button>
          )}
        </p>
      )}
      {F.spread && (
        <div className="month-fill__p">
          <b>{F.spread.head}</b>
          {F.spread.out.length > 0 && (
            <ul className="month-fill__list">
              {F.spread.out.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {F.stopped && <p className="month-fill__p">Οι υπόλοιπες μέρες έμειναν όπως ήταν.</p>}
      {fillHolidays(
        F.state.settings,
        F.done.map((x) => x.date),
      ) && (
        <p className="note month-fill__p">
          {fillHolidays(
            F.state.settings,
            F.done.map((x) => x.date),
          )}
        </p>
      )}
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
function warnBlock(F: MonthFill, wl: string[], we: string[], ww: string[]) {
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
      {ww.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>⚠ Χωρίς αριθμό όπλου {ww.length}</h3>
            <span>Μπήκαν σε ένοπλη υπηρεσία χωρίς αριθμό όπλου· δεν άλλαξε τίποτα</span>
          </div>
          <WarnList items={ww} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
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

// The buttons of the run view: «Σταμάτα» while it runs; after it «Πάρ' το πίσω» (one undo) and «Εντάξει».
function runFooter(F: MonthFill, running: boolean, onClose: () => void) {
  if (running)
    return (
      <Button variant="outline" data-autofocus="" onClick={F.stopNow}>
        Σταμάτα
      </Button>
    );
  return (
    <>
      {F.back && (
        <Button
          variant="outline"
          onClick={() => {
            F.back?.fn();
            onClose();
          }}
          data-tip="Σβήνει όλη τη συμπλήρωση με μία κίνηση"
        >
          Πάρ' το πίσω
        </Button>
      )}
      <Button data-autofocus="" onClick={onClose}>
        Εντάξει
      </Button>
    </>
  );
}

// The second view: the bar while it runs, then the boxes, the warnings and the days.
function runView(F: MonthFill, onClose: () => void, onRules?: () => void) {
  const { done, total, left, stopped, phase } = F;
  const n = done.reduce((a, x) => a + x.n, 0);
  const emp = done.filter((x) => x.empty);
  const split = warnSplit(done.flatMap((x) => x.warn.map((w) => dm(x.date) + ' ' + w)));
  const { forced: wl, empty: we } = split;
  const ww = dutyShows(F.state.settings).weapons ? split.weapon : [];
  const running = phase === 'run';
  const last = done[done.length - 1];
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  const emptyN = emp.reduce((a, x) => a + x.empty, 0);
  const title = running
    ? 'Συμπλήρωση… ' + done.length + ' από ' + total + ' μέρες'
    : stopped
      ? 'Σταμάτησε στις ' + done.length + ' από ' + total + ' μέρες'
      : 'Γέμισαν ' + n + ' από τις ' + (n + emptyN) + ' θέσεις';
  const desc =
    !running && last ? span({ from: done[0].date, to: last.date, dates: done.map((x) => x.date) }, '') : undefined;
  return (
    <Dialog
      title={title}
      description={desc}
      onClose={running ? F.stopNow : onClose}
      closeOnOverlay={false}
      footer={runFooter(F, running, onClose)}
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
          {summaryBoxes(F, emp, wl.length, ww.length, onRules)}
          {warnBlock(F, wl, we, ww)}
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

/** «Συμπλήρωσε τον μήνα…»: mounted only while open. */
export function MonthFillDialog({ onClose, onDone, onRules }: MonthFillDialogProps) {
  const F = useMonthFill(onDone);
  return F.phase === 'pick' ? pickView(F, onClose) : runView(F, onClose, onRules);
}
