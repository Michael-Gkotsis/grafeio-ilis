// Στρατιώτες › «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a): soldiers × days of the month with the duty (seat code),
// the leave / medical record, the move, the Έξοδος/ΔΝ and the exception from duties.
// Purpose: `MonthCalView`: the bar (month, platoon, Excel, print), the shared `MonthGrid` (drag over the days → menu),
//   the legend and the dialogs.
// Does NOT: hold the state or write (model/useMonthCal.tsx) or compute a cell (core/cadre/monthCal.ts).
// Owner layer: renderer/pages/people. Why: ported from main #434 in the rewrite design: the same grid and bar as the
//   «Πρόγραμμα αδειών» of the cadre, BEM classes in monthCal.css.
// Covering test: test/month-cal-7a.test.ts.
import { useMemo, type ReactNode } from 'react';
import { monthLabel } from '../../../../core/cadre/plan';
import { CAL_DN, CAL_OUT } from '../../../../core/cadre/monthCal';
import { seriesNote } from '../../../../core/esso/seriesNote';
import { isUnit } from '../../../../core/model/mode';
import { autoOn } from '../../../../core/outs/autoOut';
import { TYPES, type Status } from '../../../../core/model/status';
import { moveStatus, statusLbl } from '../../../../core/people/kinds';
import { clearableIn } from '../../../../core/statuses/clearable';
import { calSeats } from '../../../../core/cadre/monthCal';
import { StatusFixDialog } from '../../../features/fix-status';
import { MoveDialog } from '../../../features/unit-moves';
import { fnShown, statusFn } from '../../../shared/lib/functions';
import { dutyShows, type DutyShows } from '../../../shared/lib/dutyShows';
import { useNav, useReadOnly, useScope, useStore, Writable } from '../../../shared/model';
import { Button, MonthGrid, todayNOf, useMonthHalves, type GridSel } from '../../../shared/ui';
import { officeBands } from '../model/calOffices';
import { useCalRows } from '../model/useCalRows';
import { EssoSplit } from '../../../features/esso-split';
import { useCalFind } from '../model/useCalFind';
import { useCalSwap, type CalSwap } from '../model/useCalSwap';
import { DUTY_OPS, useCalDuty } from '../model/useCalDuty';
import { useCalWarns } from '../model/useCalWarns';
import { dutyWhy } from '../model/calDutyView';
import { CalWarnBar } from './CalWarnBar';
import { CalWarnList } from './CalWarnList';
import { useMonthCal, type MonthCal } from '../model/useMonthCal';
import { CalAskDialog } from './CalAskDialog';
import { CalMenu } from './CalMenu';
import { CalFindBar, calTitle } from './CalFindBar';
import { CalMore } from './CalMore';

/** The column widths of this calendar in px (name, day, «Υπ.»). */
const CAL_COLS = { name: 178, day: 27, side: 122 };

/** A total draws this many rows at a time: 60 rows × 31 days, more than a screen holds. */
const TOTAL_STEP = 60;

/** The colours of the legend, without those of closed functions. */
function legendOf(D: DutyShows): [string, string][] {
  const abs = [D.leave && 'Άδεια', D.med && (D.leave ? 'ιατρικό' : 'Ιατρικό')].filter(Boolean).join(' / ');
  const all: (false | '' | [string, string])[] = [
    D.guard && ['mg-duty', 'Υπηρεσία (κωδικός θέσης)'],
    !!abs && ['mg-abs', abs],
    D.outs && ['mg-out', CAL_OUT + ' / ' + CAL_DN],
    D.guard && ['mg-skip', 'Εξαίρεση από υπηρεσίες'],
    D.kin && ['mg-mv', 'Κίνηση (κωδικός λόγου)'],
    ['mg-we', 'ΣΚ'],
    ['mg-hol', 'Αργία'],
  ];
  return all.filter((x): x is [string, string] => !!x);
}

/** The line under the grid: what the menu writes and what «Υπ.» counts. */
function hintOf(D: DutyShows): string {
  const how = [
    D.leave && 'Η Άδεια… ανοίγει το ίδιο παράθυρο με τις Άδειες',
    D.outs && (D.leave ? 'η Έξοδος γράφεται όπως στους Εξοδούχους' : 'Η Έξοδος γράφεται όπως στους Εξοδούχους'),
  ]
    .filter(Boolean)
    .join('· ');
  return [
    'Σύρε πάνω στις μέρες ενός στρατιώτη και διάλεξε.',
    how && how + '.',
    D.guard && 'Υπ. = υπηρεσίες του μήνα, όπως στον Έλεγχο υπηρεσιών.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The bar: month arrows, the platoons, «Ανταλλαγή υπηρεσιών» and the two exports. */
function CalBar({ C, sw, halves }: { C: MonthCal; sw: CalSwap; halves: ReactNode }) {
  const { today } = useStore();
  const nav = useNav();
  const none = C.base.rows.length ? undefined : 'Δεν υπάρχουν στρατιώτες';
  return (
    <div className="plan__bar">
      <div className="plan__month">
        <Button variant="outline" size="icon" aria-label="Προηγούμενος μήνας" onClick={() => C.go(-1)}>
          ‹
        </Button>
        <b>{monthLabel(C.ym)}</b>
        <Button variant="outline" size="icon" aria-label="Επόμενος μήνας" onClick={() => C.go(1)}>
          ›
        </Button>
        {C.ym !== today.slice(0, 7) && (
          <Button variant="ghost" size="sm" onClick={() => nav.set({ calmonth: undefined })}>
            Σήμερα
          </Button>
        )}
      </div>
      {halves}
      {/* the swap writes; so do the two papers below (Office levels 1.7). A narrow month keeps them in «Περισσότερα». */}
      {C.D.guard && (
        <Writable>
          {!halves && (
            <button
              type="button"
              className="ui-chip"
              aria-pressed={sw.on}
              onClick={sw.flip}
              data-tip="Άλλαξε υπηρεσίες ανάμεσα σε δύο στρατιώτες: πάτα μια υπηρεσία, μετά την άλλη"
            >
              {sw.on ? '✓ ' : ''}Ανταλλαγή υπηρεσιών
            </button>
          )}
          {sw.on && (
            <span className="note cal__swap">
              {sw.first
                ? 'Τώρα πάτα το δεύτερο κελί (άλλη υπηρεσία, ή κενό κελί της ίδιας μέρας).'
                : 'Πάτα μια υπηρεσία, μετά την άλλη.'}
            </span>
          )}
        </Writable>
      )}
      <span className="cal__gap" />
      <Writable>
        {halves ? (
          <CalMore C={C} sw={sw} />
        ) : (
          <span className="cal__acts">
            <Button
              variant="outline"
              disabled={!!C.xl || !C.base.rows.length}
              why={none}
              onClick={() => C.exportXl(false)}
              data-tip="Νέο Excel: ένα φύλλο ανά ουλαμό"
            >
              {C.xl === 'xl' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
            </Button>
            <Button
              variant="outline"
              disabled={!!C.xl || !C.base.rows.length}
              why={none}
              onClick={() => C.exportXl(true)}
              data-tip="Άνοιγμα της εκτύπωσης (A4 οριζόντια)"
            >
              {C.xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}
            </Button>
          </span>
        )}
      </Writable>
    </div>
  );
}

/** The legend of the colours and the hint under the grid. */
function CalLegend({ ym }: { ym: string }) {
  const { state } = useStore();
  const D = dutyShows(state.settings);
  const series = seriesNote(state.settings, ym);
  return (
    <>
      {series && <p className="mg-hint">{series}</p>}
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend */}
      <div className="mg-legend" role="group" aria-label="Υπόμνημα">
        {legendOf(D).map(([cls, label]) => (
          <span key={cls}>
            <i className={'mg-sw ' + cls} />
            {label}
          </span>
        ))}
      </div>
      {/* the drag picks days to write: a read-only office has no such gesture (Office levels 1.7) */}
      <Writable>
        <p className="mg-hint">{hintOf(D)}</p>
      </Writable>
    </>
  );
}

/** The tab «Ημερολόγιο μήνα» of the soldiers. */
export function MonthCalView() {
  const { state, today } = useStore();
  const nav = useNav();
  const C = useMonthCal();
  const sw = useCalSwap(C.model);
  const cd = useCalDuty();
  const F = useCalFind(C.model);
  const H = useMonthHalves(C.ym, C.model.days.length, todayNOf(C.ym, today), CAL_COLS);
  const W = useCalWarns(C.base, C.model, F.rows, H.show);
  const joined = state.joined;
  const below = !!useScope().office;
  // the rows that match; the menu, the swap and the ⚠ still read the whole model (a hidden row is only not drawn)
  const shown = useMemo(() => ({ ...C.model, rows: F.rows }), [C.model, F.rows]);
  const people = useCalRows(shown, sw.first, W.warns, C.D.guard);
  const rows = useMemo(() => (joined ? officeBands(people, F.rows, joined) : people), [joined, people, F.rows]);
  const ro = useReadOnly(); // every row of the day menu writes: a read-only office picks no days
  const menu = (sel: GridSel, close: () => void) => {
    const r = C.model.rows.find((x) => String(x.p.id) === sel.row);
    if (!r) return null;
    const from = C.model.days[sel.from].d;
    const to = C.model.days[sel.to].d;
    const pick = { p: r.p, from, to };
    const cs = r.cells.slice(sel.from, sel.to + 1);
    const empty = !cs.some((c) => (c.kind === 'out' && !c.auto) || c.skip || c.stay);
    // «Μένει μέσα» only when the span has an automatic exit or a «Μένει»; «Έξοδος ✓» when every cell is already an exit
    const au = cs.filter((c) => c.auto || c.stay);
    const oi = {
      stay: au.length > 0,
      stayOn: au.length > 0 && au.every((c) => c.stay),
      allOut: cs.every((c) => c.kind === 'out' && c.text === CAL_OUT),
    };
    // the leave / medical record under the span: its usual correction opens; not a move reason (its correction would
    // make it an «Απόσπαση»; it changes with «Κίνηση δύναμης…», main #463)
    const edits = state.statuses
      .filter(
        (t) =>
          t.pid === r.p.id &&
          TYPES[t.type].cat !== 'out' &&
          TYPES[t.type].cat !== 'pun' &&
          !moveStatus(t) &&
          fnShown(state.settings, statusFn(t, state.settings.lists)) &&
          t.from <= to &&
          (t.open || t.to >= from),
      )
      .slice(0, 4);
    // «Σβήσε καταστάσεις» cuts the whole span: it is off when the span holds a record of a closed function
    const cut = clearableIn(state, r.p.id, from, to);
    const seen = cut.every((x) => fnShown(state.settings, statusFn(x, state.settings.lists)));
    const clearSt = seen ? [...new Set(cut.map((x) => statusLbl(x, state.settings.lists)))] : [];
    const k = from === to && r.cells[sel.from].kind === 'duty' ? calSeats(state, r.p.id, from, from)[0]?.k : undefined;
    const dates = C.model.days.slice(sel.from, sel.to + 1).map((d) => d.d);
    const duty = { why: C.D.guard ? dutyWhy(state, r.p, dates) : null, ...(k ? { k } : {}) };
    const go = (op: string, st?: Status) => {
      if (!DUTY_OPS.has(op)) return C.choose(pick, op, close, st);
      close();
      cd.op(op, pick, sw.open);
    };
    return (
      <CalMenu
        key={r.p.id + from + to}
        pick={pick}
        empty={empty}
        edits={edits}
        duty={duty}
        clearSt={clearSt}
        mv={isUnit(state.settings) && C.D.kin}
        oi={oi}
        go={go}
      />
    );
  };
  return (
    <div className="plan" data-month-cal="" ref={W.rootRef}>
      <CalBar C={C} sw={sw} halves={H.bar} />
      {C.base.rows.length > 0 && <EssoSplit E={F.E} />}
      {C.base.rows.length > 0 && (
        <CalFindBar F={F} units={C.model.units} unit={C.unit} onUnit={(id) => nav.set({ calUnit: id })} />
      )}
      {C.D.guard && C.model.rows.length > 0 && <CalWarnBar W={W} mm={C.ym.slice(5, 7)} />}
      {autoOn(state) && C.D.outs && (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend
        <div className="mg-legend mg-legend--auto" role="group" aria-label="Υπόμνημα αυτόματων εξοδούχων">
          <span>
            <i className="mg-sw mg-out" />
            {CAL_OUT} έξοδος που όρισες
          </span>
          <span>
            <i className="mg-sw mg-out mg-auto" />
            {CAL_OUT} αυτόματα: δεν έχει {C.D.guard ? 'υπηρεσία ή κατάσταση' : 'κατάσταση'} που τον κρατά μέσα
          </span>
          <span>
            <i className="mg-sw mg-stay" />
            {C.D.guard ? 'κενό: μένει μέσα, ή η μέρα δεν έχει ακόμα υπηρεσίες' : 'κενό: μένει μέσα'}
          </span>
        </div>
      )}
      {!C.model.rows.length ? (
        <div className="ui-card empty">
          {joined ? 'Κανείς τον μήνα αυτό.' : 'Κανείς σε αυτόν τον ουλαμό τον μήνα αυτό.'}
        </div>
      ) : !rows.length ? (
        <div className="ui-card empty">
          Κανείς δεν ταιριάζει.{' '}
          <Button variant="link" onClick={F.clear}>
            Βγάλε τα φίλτρα
          </Button>
        </div>
      ) : (
        <MonthGrid
          days={C.model.days}
          rows={rows}
          headLabel={calTitle(F.find, people.length, F.settings)}
          todayN={todayNOf(C.ym, today)}
          tailLabel={C.D.guard ? 'Υπ.' : undefined}
          label={'Ημερολόγιο μήνα ' + monthLabel(C.ym)}
          menu={ro ? undefined : menu}
          dock
          step={joined || below ? TOTAL_STEP : undefined}
          reach={W.reach}
          half={H.range}
          onPick={ro ? undefined : sw.pick}
        />
      )}
      {C.model.rows.length > 0 && <p className="note mg-count">{people.length + ' από ' + C.base.rows.length}</p>}
      <CalLegend ym={C.ym} />
      {C.ask && (
        <CalAskDialog
          ask={C.ask}
          onClose={() => C.setAsk(null)}
          onSave={(why) => {
            const a = C.ask!;
            C.setAsk(null);
            C.apply(a.pick, a.kind, a.seats.length > 0, why);
          }}
        />
      )}
      {C.fix && <StatusFixDialog st={C.fix} onClose={() => C.setFix(null)} />}
      {C.mvAt && <MoveDialog p={C.mvAt.p} init={C.mvAt.init} onClose={() => C.setMvAt(null)} />}
      {C.D.guard && W.listOpen && <CalWarnList W={W} ym={C.ym} />}
      {sw.node}
      {cd.node}
    </div>
  );
}
