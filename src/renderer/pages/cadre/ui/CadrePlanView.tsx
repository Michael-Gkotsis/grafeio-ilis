// «Στελέχη › Πρόγραμμα αδειών» (Michael, 17/11, a sergeant's proposal): cadre members × days of the month.
// Purpose: `CadrePlanView` shows the status of every day of the month. Drag over the days of one row (or click and Shift+click)
//   and pick a leave kind, «Απαλλαγή», another status, «Δεν θέλει υπηρεσία», or clear. The month and the filter live in the
//   nav params `cmonth` and `cpf`.
// Does NOT: compute the rules (core/cadre/plan.ts, balance.ts) or write by itself (model/usePlanWrite.tsx).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts); the grid is the shared `MonthGrid`.
// Covering test: test/cadre-leave-screens.test.ts, test/cadre-plan.test.ts.
import { useMemo, type ReactNode } from 'react';
import { monthIndex, monthLabel, planFilters, planRows, shiftMonth } from '../../../../shared/cadrePlan';
import { HK } from '../../../../shared/unit';
import { useNav, useReadOnly, useStore, Writable } from '../../../shared/model';
import { Button, MonthGrid, Select, todayNOf, useMonthHalves, type GridSel, type ValueEvent } from '../../../shared/ui';
import { FAM_NAME, type PlanOp } from '../model/planOps';
import { usePlanRows } from '../model/usePlanRows';
import { filterCadre, groupChoices, sexChoices } from '../model/cadreFind';
import { useCadreFind } from '../model/useCadreFind';
import { CadreFindBar, cadreTitle } from './CadreFindBar';
import { usePlanWrite } from '../model/usePlanWrite';
import { FreeDialog } from '../../../features/cadre-edit';
import { PlanAskDialog } from './PlanAskDialog';
import { PlanMenu } from './PlanMenu';
import { cadreShows } from '../model/cadreShows';

/** Props of `CadrePlanView`. `onOpen` opens the card of a member with the ids of the rows (for the Up/Down walk). */
export interface CadrePlanViewProps {
  onOpen: (id: string, ids: string[]) => void;
}

const LEGEND = (['ka', 'amd', 'leave', 'apal', 'other'] as const).map((fam) => ({
  cls: 'mg-' + fam,
  label: FAM_NAME[fam],
}));

/** The month, the data and the filters read from the state and the nav params. */
function usePlanData() {
  const { state, today } = useStore();
  const nav = useNav();
  const ym: string = /^\d{4}-\d{2}$/.test(nav.params.cmonth || '') ? nav.params.cmonth : today.slice(0, 7);
  const filter: string = nav.params.cpf || 'all';
  const index = useMemo(() => monthIndex(state, ym), [state.cadreAbs, state.cadreNoDuty, state.settings, ym]);
  const filters = useMemo(() => planFilters(), []);
  const all = useMemo(() => planRows(state, index, 'all', filters), [state.cadreList, state.settings, index, filters]);
  const counts = useMemo(
    () => Object.fromEntries(filters.map((f) => [f.id, planRows(state, index, f.id, filters).length])),
    [state.cadreList, state.settings, index, filters],
  );
  const people = useMemo(
    () => planRows(state, index, filter, filters),
    [state.cadreList, state.settings, index, filter, filters],
  );
  return { ym, filter, index, filters, all, counts, people };
}

/** «Δείξε»: the old row filter of the leave plan (all, officers, NCOs, with a leave, a duty group). */
function ShowSelect({ d }: { d: ReturnType<typeof usePlanData> }) {
  const nav = useNav();
  const { filter, filters, counts } = d;
  return (
    <span className="plan__show">
      <span className="plan__show-label">Δείξε:</span>
      <Select
        className="ui-input"
        aria-label="Δείξε"
        value={filters.some((x) => x.id === filter) ? filter : 'all'}
        onChange={(e: ValueEvent) => nav.set({ cpf: e.target.value === 'all' ? undefined : e.target.value })}
      >
        {filters.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label + ' (' + (counts[f.id] || 0) + ')'}
          </option>
        ))}
      </Select>
    </span>
  );
}

/** The column widths of this calendar in px (name, day, «Μένουν»). */
const PLAN_COLS = { name: 178, day: 27, side: 122 };

/** The bar: month arrows, the row filters and the two exports. */
function PlanBar({
  d,
  w,
  halves,
}: {
  d: ReturnType<typeof usePlanData>;
  w: ReturnType<typeof usePlanWrite>;
  halves: ReactNode;
}) {
  const { today } = useStore();
  const nav = useNav();
  const { ym, people } = d;
  const go = (n: number) =>
    nav.set({ cmonth: shiftMonth(ym, n) === today.slice(0, 7) ? undefined : shiftMonth(ym, n) });
  const noRows = people.length ? undefined : 'Δεν υπάρχουν στελέχη';
  return (
    <div className="plan__bar">
      <div className="plan__month">
        <Button variant="outline" size="icon" aria-label="Προηγούμενος μήνας" onClick={() => go(-1)}>
          ‹
        </Button>
        <b>{monthLabel(ym)}</b>
        <Button variant="outline" size="icon" aria-label="Επόμενος μήνας" onClick={() => go(1)}>
          ›
        </Button>
        {ym !== today.slice(0, 7) && (
          <Button variant="ghost" size="sm" onClick={() => nav.set({ cmonth: undefined })}>
            Σήμερα
          </Button>
        )}
      </div>
      {halves}
      <span style={{ flex: 1 }} />
      {/* the two papers: none in a read-only office (Office levels 1.7) */}
      <Writable>
        <Button
          variant="outline"
          disabled={!!w.xl || !people.length}
          why={noRows}
          onClick={() => w.exportXl(false)}
          data-tip="Νέο Excel: το πρόγραμμα αυτού του μήνα (όπως το βλέπεις)"
        >
          {w.xl === 'xl' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
        </Button>
        <Button
          variant="outline"
          disabled={!!w.xl || !people.length}
          why={noRows}
          onClick={() => w.exportXl(true)}
          data-tip="Άνοιγμα της εκτύπωσης (A4 οριζόντια, μία σελίδα φάρδος)"
        >
          {w.xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}
        </Button>
      </Writable>
    </div>
  );
}

/** The legend of the colours and the hint under the grid. */
function PlanLegend() {
  const { hkai, duty } = cadreShows(useStore().state.settings);
  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend */}
      <div className="mg-legend" role="group" aria-label="Υπόμνημα">
        {LEGEND.map((l) => (
          <span key={l.cls}>
            <i className={'mg-sw ' + l.cls} />
            {l.label}
          </span>
        ))}
        {duty && (
          <span>
            <i className="mg-sw mg-no">✕</i>Δεν θέλει υπηρεσία (μόνο για το πρόγραμμα{hkai ? ', όχι στην ' + HK() : ''})
          </span>
        )}
        <span>
          <i className="mg-sw mg-we" />
          ΣΚ
        </span>
        <span>
          <i className="mg-sw mg-hol" />
          Αργία
        </span>
      </div>
      {/* the drag picks days to write: a read-only office has no such gesture (Office levels 1.7) */}
      <Writable>
        <p className="mg-hint">
          Σύρε πάνω στις μέρες ενός στελέχους (ή κλικ και Shift+κλικ) και διάλεξε τι είναι. Οι άδειες γράφονται ως
          κανονικές καταστάσεις στελεχών ({hkai ? HK() + ', ' : ''}ΣΤΕΛΕΧΗ.xlsx όπως όταν τις βάζεις από την καρτέλα)
          και κόβουν τις μέρες από το υπόλοιπο.
        </p>
      </Writable>
    </>
  );
}

/** The page body of the «Πρόγραμμα αδειών» view. */
export function CadrePlanView({ onOpen }: CadrePlanViewProps) {
  const nav = useNav();
  const d = usePlanData();
  const { ym, index, people, all } = d;
  const w = usePlanWrite(ym, d.filter);
  const { state, today } = useStore();
  const H = useMonthHalves(ym, index.days.length, todayNOf(ym, today), PLAN_COLS);
  const F = useCadreFind();
  // the rows that match the search and the filters; the menu still looks in `people`, and the Excel and the print write all
  const shown = useMemo(() => filterCadre(people, F.applied, state), [people, F.applied, state.cadreDutyOf, state.settings, state.ownFields]);
  const rows = usePlanRows(shown, index, Number(ym.slice(0, 4)), onOpen);
  const ro = useReadOnly(); // every row of the day menu writes: a read-only office picks no days
  const menu = (sel: GridSel, close: () => void) => {
    const c = people.find((x) => x.id === sel.row);
    if (!c) return null;
    const from = index.days[sel.from].d;
    const to = index.days[sel.to].d;
    const cs = index.cells.get(c.id);
    const nd = index.noDuty.get(c.id);
    const days = index.days.slice(sel.from, sel.to + 1);
    const empty = !days.some((_, k) => cs?.[sel.from + k] || nd?.[sel.from + k]);
    return (
      <PlanMenu
        key={c.id + from + to}
        pick={{ c, from, to }}
        empty={empty}
        go={(op: PlanOp) => w.choose({ c, from, to }, op, close)}
      />
    );
  };
  return (
    <div className="plan" data-cadre-plan="">
      <PlanBar d={d} w={w} halves={H.bar} />
      {all.length > 0 && (
        <CadreFindBar
          find={F.find}
          onQ={(q) => F.set({ q })}
          onRank={(rank) => F.set({ rank })}
          onSex={(sex) => F.set({ sex })}
          grp={F.find.grp}
          groups={groupChoices(state.settings)}
          onGrp={(grp) => F.set({ grp })}
          sexes={sexChoices(all)}
          own={{ ownGroups: F.ownGroups, fields: F.fields, onOwn: (own) => F.set({ own }) }}
        >
          <ShowSelect d={d} />
        </CadreFindBar>
      )}
      {!all.length ? (
        <div className="ui-card empty">Δεν υπάρχουν ενεργά στελέχη. Πέρασέ τα από τη «Λίστα».</div>
      ) : !people.length ? (
        <div className="ui-card empty">
          Κανείς δεν ταιριάζει στο φίλτρο.{' '}
          <Button variant="link" onClick={() => nav.set({ cpf: undefined })}>
            Δες όλους
          </Button>
        </div>
      ) : !shown.length ? (
        <div className="ui-card empty">
          Κανείς δεν ταιριάζει στην αναζήτηση.{' '}
          <Button variant="link" onClick={F.clear}>
            Βγάλε τα φίλτρα
          </Button>
        </div>
      ) : (
        <MonthGrid
          dock
          days={index.days}
          rows={rows}
          todayN={todayNOf(ym, today)}
          half={H.range}
          headLabel={cadreTitle('Στελέχη', F.applied, shown.length, all.length)}
          tailLabel={'Μένουν ' + ym.slice(0, 4)}
          label={'Πρόγραμμα αδειών ' + monthLabel(ym)}
          menu={ro ? undefined : menu}
        />
      )}
      {shown.length > 0 && (
        <p className="note mg-count">{shown.length + ' από ' + all.length}</p>
      )}
      <PlanLegend />
      {w.ask && (
        <PlanAskDialog
          ask={w.ask}
          onClose={() => w.setAsk(null)}
          onSave={(a) => {
            w.setAsk(null);
            w.proceed(a.pick, { t: 'state', kind: a.kind }, true);
          }}
        />
      )}
      {w.freeAsk && (
        <FreeDialog
          list={w.freeAsk.list}
          onClose={() => w.setFreeAsk(null)}
          onPick={(free: boolean) => {
            const a = w.freeAsk;
            w.setFreeAsk(null);
            if (a) w.write(a.pick, a.op, a.replace, free ? a.list : undefined);
          }}
        />
      )}
    </div>
  );
}
