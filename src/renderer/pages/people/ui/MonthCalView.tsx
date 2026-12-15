// Στρατιώτες › «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a): soldiers × days of the month with the duty (seat code),
// the leave / medical record, the move, the Έξοδος/ΔΝ and the exception from duties.
// Purpose: `MonthCalView`: the bar (month, platoon, Excel, print), the shared `MonthGrid` (drag over the days → menu),
//   the legend and the dialogs.
// Does NOT: hold the state or write (model/useMonthCal.tsx) or compute a cell (core/cadre/monthCal.ts).
// Owner layer: renderer/pages/people. Why: ported from main #434 in the rewrite design: the same grid and bar as the
//   «Πρόγραμμα αδειών» of the cadre, BEM classes in monthCal.css.
// Covering test: test/month-cal-7a.test.ts.
import { useMemo } from 'react';
import { monthLabel } from '../../../../core/cadre/plan';
import { CAL_DN, CAL_OUT } from '../../../../core/cadre/monthCal';
import { seriesNote } from '../../../../core/esso/seriesNote';
import { UNIT } from '../../../../core/model/unit';
import { isUnit } from '../../../../core/model/mode';
import { autoOn } from '../../../../core/outs/autoOut';
import { TYPES, type Status } from '../../../../core/model/status';
import { moveStatus } from '../../../../core/people/kinds';
import { calSeats } from '../../../../core/cadre/monthCal';
import { StatusFixDialog } from '../../../features/fix-status';
import { MoveDialog } from '../../../features/unit-moves';
import { useNav, useReadOnly, useStore, Writable } from '../../../shared/model';
import { Button, MonthGrid, todayNOf, type GridSel } from '../../../shared/ui';
import { useCalRows } from '../model/useCalRows';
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

const LEGEND = [
  ['mg-duty', 'Υπηρεσία (κωδικός θέσης)'],
  ['mg-abs', 'Άδεια / ιατρικό'],
  ['mg-out', CAL_OUT + ' / ' + CAL_DN],
  ['mg-skip', 'Εξαίρεση από υπηρεσίες'],
  ['mg-mv', 'Κίνηση (κωδικός λόγου)'],
  ['mg-we', 'ΣΚ'],
  ['mg-hol', 'Αργία'],
];

/** The bar: month arrows, the platoons, «Ανταλλαγή υπηρεσιών» and the two exports. */
function CalBar({ C, sw }: { C: MonthCal; sw: CalSwap }) {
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
<<<<<<< HEAD
=======
      <Strip role="group" aria-label="Ουλαμός">
        {[...C.base.units, { id: 'all', label: UNIT().all }].map((u) => (
          <button
            key={u.id}
            type="button"
            className="ui-chip"
            aria-pressed={C.unit === u.id}
            onClick={() => nav.set({ calUnit: u.id })}
          >
            {u.label}
          </button>
        ))}
      </Strip>
>>>>>>> origin/main
      {/* the swap writes; so do the two papers below (Office levels 1.7) */}
      <Writable>
        <button
          type="button"
          className="ui-chip"
          aria-pressed={sw.on}
          onClick={sw.flip}
          data-tip="Άλλαξε υπηρεσίες ανάμεσα σε δύο στρατιώτες: πάτα μια υπηρεσία, μετά την άλλη"
        >
          {sw.on ? '✓ ' : ''}Ανταλλαγή υπηρεσιών
        </button>
        {sw.on && (
          <span className="note cal__swap">
            {sw.first
              ? 'Τώρα πάτα το δεύτερο κελί (άλλη υπηρεσία, ή κενό κελί της ίδιας μέρας).'
              : 'Πάτα μια υπηρεσία, μετά την άλλη.'}
          </span>
        )}
      </Writable>
      <span className="cal__gap" />
      <Writable>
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
      </Writable>
    </div>
  );
}

/** The legend of the colours and the hint under the grid. */
function CalLegend({ ym }: { ym: string }) {
  const { state } = useStore();
  const series = seriesNote(state.settings, ym);
  return (
    <>
      {series && <p className="mg-hint">{series}</p>}
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend */}
      <div className="mg-legend" role="group" aria-label="Υπόμνημα">
        {LEGEND.map(([cls, label]) => (
          <span key={cls}>
            <i className={'mg-sw ' + cls} />
            {label}
          </span>
        ))}
      </div>
      {/* the drag picks days to write: a read-only office has no such gesture (Office levels 1.7) */}
      <Writable>
        <p className="mg-hint">
          Σύρε πάνω στις μέρες ενός στρατιώτη και διάλεξε. Η Άδεια… ανοίγει το ίδιο παράθυρο με τις Άδειες· η Έξοδος
          γράφεται όπως στους Εξοδούχους. Υπ. = υπηρεσίες του μήνα, όπως στον Έλεγχο υπηρεσιών.
        </p>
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
  const W = useCalWarns(C.base, C.model);
  const F = useCalFind(C.model);
  // the rows that match; the menu, the swap and the ⚠ still read the whole model (a hidden row is only not drawn)
  const shown = useMemo(() => ({ ...C.model, rows: F.rows }), [C.model, F.rows]);
  const rows = useCalRows(shown, sw.first, W.warns);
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
          t.from <= to &&
          (t.open || t.to >= from),
      )
      .slice(0, 4);
    const k = from === to && r.cells[sel.from].kind === 'duty' ? calSeats(state, r.p.id, from, from)[0]?.k : undefined;
    const dates = C.model.days.slice(sel.from, sel.to + 1).map((d) => d.d);
    const duty = { why: dutyWhy(state, r.p, dates), ...(k ? { k } : {}) };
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
        mv={isUnit(state.settings)}
        oi={oi}
        go={go}
      />
    );
  };
  return (
    <div className="plan" data-month-cal="" ref={W.rootRef}>
      <CalBar C={C} sw={sw} />
      {C.base.rows.length > 0 && (
        <CalFindBar F={F} units={C.base.units} unit={C.unit} onUnit={(id) => nav.set({ calUnit: id })} />
      )}
      {C.model.rows.length > 0 && <CalWarnBar W={W} mm={C.ym.slice(5, 7)} />}
      {autoOn(state) && (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend
        <div className="mg-legend mg-legend--auto" role="group" aria-label="Υπόμνημα αυτόματων εξοδούχων">
          <span>
            <i className="mg-sw mg-out" />
            {CAL_OUT} έξοδος που όρισες
          </span>
          <span>
            <i className="mg-sw mg-out mg-auto" />
            {CAL_OUT} αυτόματα: δεν έχει υπηρεσία ή κατάσταση που τον κρατά μέσα
          </span>
          <span>
            <i className="mg-sw mg-stay" />
            κενό: μένει μέσα, ή η μέρα δεν έχει ακόμα υπηρεσίες
          </span>
        </div>
      )}
      {!C.model.rows.length ? (
        <div className="ui-card empty">Κανείς σε αυτόν τον ουλαμό τον μήνα αυτό.</div>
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
          headLabel={calTitle(F.find, rows.length)}
          todayN={todayNOf(C.ym, today)}
          tailLabel="Υπ."
          label={'Ημερολόγιο μήνα ' + monthLabel(C.ym)}
          menu={ro ? undefined : menu}
          dock
          onPick={ro ? undefined : sw.pick}
        />
      )}
      {C.model.rows.length > 0 && (
        <p className="note mg-count">
          {rows.length + ' από ' + C.base.rows.length}
        </p>
      )}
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
      {W.listOpen && <CalWarnList W={W} ym={C.ym} />}
      {sw.node}
      {cd.node}
    </div>
  );
}
