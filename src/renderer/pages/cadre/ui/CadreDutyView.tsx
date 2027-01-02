// «Στελέχη › Υπηρεσίες στελεχών» (Michael, 17/11, a sergeant's proposal): the duty schedule of the month for the cadre.
// Purpose: `CadreDutyView` shows members × days («Ανά άτομο») or services × days («Ανά υπηρεσία») in the shared `MonthGrid`.
//   A click on a cell (or a drag over one row) picks a service or a member, or removes. What does not fit (leave, restriction,
//   limit, rest, a second duty) shows as ⚠ and asks for a cause; it never blocks. The month and the filters live in the nav
//   params `cmonth`, `cdm` and `cdg`.
// Does NOT: compute the rules (core/cadre/duty*.ts), write by itself (model/useDutyWrite.tsx) or touch the soldiers' duties.
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344).
// Covering test: test/cadre-duty-screens.test.ts, test/cadre-duty-roster.test.ts.
import { useMemo, type ReactNode } from 'react';
import { weekday } from '../../../../shared/dates';
import { monthLabel, shiftMonth } from '../../../../shared/cadrePlan';
import { rankTxt } from '../../../../shared/ranks';
import type { Cadre, CadreService } from '../../../../shared/domain';
import { serviceOf, type Reason } from '../../../../shared/cadreDuty';
import { useNav, useReadOnly, useStore, Writable } from '../../../shared/model';
import { Button, GoLink, MonthGrid, Segmented, todayNOf, useMonthHalves, type GridSel } from '../../../shared/ui';
import { cadreShows } from '../model/cadreShows';
import { rowCid, usePersonRows, useSvcRows } from '../model/dutyRows';
import { useDutyData } from '../model/useDutyData';
import { useCadreFind } from '../model/useCadreFind';
import { cadreTitle, CadreFindBar } from './CadreFindBar';
import { cadreFindOn, filterSections, groupChoices, sexChoices } from '../model/cadreFind';
import { useDutyFill } from '../model/useDutyFill';
import { useDutyWrite } from '../model/useDutyWrite';
import { useDutyOnce } from '../../../features/duty-once';
import { PersonMenu, SvcMenu } from './DutyMenus';
import { DutyClearDialog, DutyFillDialog } from './DutyFillDialog';
import { DutySide } from './DutySide';
import { DutyWhyDialog } from './DutyWhyDialog';

/**
 * The day index the grid scrolls to when it opens: the Monday of the week of today, or the 1st when the month shown is not
 * the month of today (P-255 h: it used to open on days 1–22). `days` are the ISO days of the month shown.
 */
export function weekStartIndex(days: string[], today: string): number {
  const i = days.indexOf(today);
  return i < 0 ? 0 : Math.max(0, i - ((weekday(today) + 6) % 7));
}

const MODES = [
  { value: 'person', label: 'Ανά άτομο' },
  { value: 'svc', label: 'Ανά υπηρεσία' },
];

/** The legend of the cells and the hint under the grid. */
function DutyLegend() {
  const { soldiers } = cadreShows(useStore().state.settings);
  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add border and legend styling to the legend */}
      <div className="mg-legend" role="group" aria-label="Υπόμνημα">
        <span>
          <i className="mg-sw mg-duty">ΑΥ</i>Υπηρεσία του προγράμματος
        </span>
        <span>
          <i className="mg-sw mg-seat">Σ</i>
          {soldiers ? 'Υπηρεσία στρατιωτών (με το χέρι)' : 'Θέση (με το χέρι)'}
        </span>
        <span>
          <i className="mg-sw mg-ka mg-faint">ΚΑ</i>Άδεια ή κατάσταση
        </span>
        <span>
          <i className="mg-sw mg-no">✕</i>Δεν θέλει υπηρεσία
        </span>
        <span>
          <i className="mg-sw mg-we" />
          ΣΚ
        </span>
        <span>
          <i className="mg-sw mg-hol" />
          Αργία
        </span>
      </div>
      {/* the click picks days to write: a read-only office has no such gesture (Office levels 1.7) */}
      <Writable>
        <p className="mg-hint">
          Κλικ σε κελί (ή σύρε σε μια γραμμή για πολλές μέρες): διάλεξε υπηρεσία ή «Βγάλε». Το ⚠ δείχνει άδεια,
          περιορισμό, όριο, ανάπαυση ή διπλή υπηρεσία· αν το βάλεις, ζητά αιτία.{' '}
          {soldiers
            ? 'Οι υπηρεσίες των στρατιωτών που έκανε με το χέρι (Σ) μετρούν στο ίδιο όριο.'
            : 'Οι θέσεις που έκανε με το χέρι (Σ) μετρούν στο ίδιο όριο.'}
        </p>
      </Writable>
    </>
  );
}

/** PE.2: the search and the filters above the table, the same bar as the leave plan. «Ομάδα» is the old group filter (`cdg`). */
function DutyFind({ d }: { d: ReturnType<typeof useDutyData> }) {
  const { state } = useStore();
  const nav = useNav();
  const F = useCadreFind();
  const svc = d.mode === 'svc';
  return (
    <CadreFindBar
      svc={svc}
      find={F.find}
      onQ={(q) => F.set({ q })}
      onRank={(rank) => F.set({ rank })}
      onSex={(sex) => F.set({ sex })}
      grp={d.gf === 'all' ? '' : d.gf.slice(2)}
      groups={groupChoices(state.settings)}
      onGrp={(id) => nav.set({ cdg: id ? 'g:' + id : undefined })}
      sexes={sexChoices(state.cadreList)}
      own={{ ownGroups: F.ownGroups, fields: F.fields, onOwn: (own) => F.set({ own }) }}
    />
  );
}

/** The column widths of this calendar in px (name, day, «Σ», «Όριο», «Μεταφ.»). */
const DUTY_COLS = { name: 150, day: 44, side: 131 };

/** The bar: month arrows, the two modes, and the two exports. */
function DutyBar({
  d,
  w,
  f,
  none,
  halves,
}: {
  d: ReturnType<typeof useDutyData>;
  w: ReturnType<typeof useDutyWrite>;
  f: ReturnType<typeof useDutyFill>;
  none: boolean;
  halves: ReactNode;
}) {
  const { today } = useStore();
  const nav = useNav();
  const { ym, mode } = d;
  const go = (n: number) =>
    nav.set({ cmonth: shiftMonth(ym, n) === today.slice(0, 7) ? undefined : shiftMonth(ym, n) });
  const noSvc = none ? 'Δεν υπάρχουν υπηρεσίες στελεχών' : undefined;
  return (
    <>
      {/* «Αποθήκευση σε Excel» is longer than «Excel» was: at 1024px the bar wraps instead of cutting «Εκτύπωση» (the CSS says nowrap) */}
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
        <Segmented
          small={true}
          label="Προβολή"
          value={mode}
          onChange={(v: string) => nav.set({ cdm: v === 'svc' ? 'svc' : undefined })}
          items={MODES}
        />
        <span style={{ flex: 1 }} />
        {/* fill, clear and the two papers write: none in a read-only office (Office levels 1.7) */}
        <Writable>
          <span className="duty__slot" data-slot="autofill">
            <Button
              disabled={none}
              why={noSvc}
              onClick={f.preview}
              data-tip="Γεμίζει μόνο τις κενές υπηρεσίες του μήνα· δεν αλλάζει ό,τι υπάρχει. Πρώτα δείχνει τι θα γίνει."
            >
              Συμπλήρωσε αυτόματα
            </Button>
            <Button
              variant="outline"
              disabled={!f.autoIds.length}
              why={f.autoIds.length ? undefined : 'Δεν υπάρχουν αυτόματες υπηρεσίες αυτόν τον μήνα'}
              onClick={f.askClear}
              data-tip="Σβήνει μόνο όσες μπήκαν αυτόματα· οι δικές σου μένουν"
            >
              Σβήσε αυτόματα
            </Button>
          </span>
          <Button
            variant="outline"
            disabled={!!w.xl || none}
            why={noSvc}
            onClick={() => w.exportXl(false)}
            data-tip="Νέο Excel: ο μήνας ανά άτομο και ανά ημέρα"
          >
            {w.xl === 'xl' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
          </Button>
          <Button
            variant="outline"
            disabled={!!w.xl || none}
            why={noSvc}
            onClick={() => w.exportXl(true)}
            data-tip="Άνοιγμα της εκτύπωσης (A4 οριζόντια, μία σελίδα φάρδος)"
          >
            {w.xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}
          </Button>
        </Writable>
      </div>
      {!none && <DutyFind d={d} />}
    </>
  );
}

/** Props of `CadreDutyView`. `onInfo` opens «Στοιχεία υπηρεσιών» of a member. */
export interface CadreDutyViewProps {
  onInfo: (c: Cadre) => void;
}

/** The page body of the «Υπηρεσίες στελεχών» view. */
export function CadreDutyView({ onInfo }: CadreDutyViewProps) {
  const { state, today } = useStore();
  const d = useDutyData();
  const { ym, mode, index, secs, check, visibleSecs, total, cfg, gf, dep } = d;
  const once = useDutyOnce(); // «Μετρά για 1» after a write or a fill (main #414)
  const w = useDutyWrite(ym, once.ask);
  const f = useDutyFill(ym, once.ask);
  const F = useCadreFind();
  const H = useMonthHalves(ym, index.days.length, todayNOf(ym, today), DUTY_COLS);
  // the search and filters cut the rows drawn; the menus, the check and the Excel still use all members and services
  const dfind = { ...F.applied, grp: '' };
  const shownSecs = useMemo(() => filterSections(visibleSecs, dfind, state), [visibleSecs, F.applied, state.settings, state.cadreDutyOf, state.ownFields]);
  const personRows = usePersonRows(shownSecs, index, ym, dep, onInfo);
  const svcRows = useSvcRows(index, gf, ym, F.applied.q);
  const days = index.days.map((x) => x.d);
  const none = !cfg.groups.length;
  const ro = useReadOnly(); // every row of the day menu writes: a read-only office picks no days
  const menu = (sel: GridSel, close: () => void): ReactNode => {
    const ds = days.slice(sel.from, sel.to + 1);
    if (mode === 'person') {
      const c = state.cadreList.find((x) => x.id === rowCid(sel.row));
      if (!c) return null;
      const remove = () => {
        close();
        const ids = (state.cadreDuties || []).filter((x) => x.cid === c.id && ds.includes(x.date)).map((x) => x.id);
        w.removeIds(ids, rankTxt(c) + ' ' + c.last + ': βγήκαν οι υπηρεσίες ' + ds[0] + '–' + ds[ds.length - 1]);
      };
      return (
        <PersonMenu
          key={c.id + ds[0] + ds.length}
          c={c}
          days={ds}
          onPick={(v: CadreService, r: Reason[]) => w.choose(c, v, ds, r, close)}
          onRemove={remove}
          onInfo={() => {
            close();
            onInfo(c);
          }}
        />
      );
    }
    const v = serviceOf(cfg, sel.row)?.svc;
    if (!v) return null;
    return (
      <SvcMenu
        key={v.id + ds[0] + ds.length}
        svc={v}
        days={ds}
        onPick={(c: Cadre, r: Reason[]) => w.choose(c, v, ds, r, close)}
        onRemove={(ids: string[]) => {
          close();
          w.removeIds(ids, v.name + ': βγήκαν υπηρεσίες');
        }}
      />
    );
  };
  const rows = mode === 'person' ? personRows : svcRows;
  const focus = weekStartIndex(days, today);
  const shownN = shownSecs.reduce((n, x) => n + x.people.length, 0);
  const cut = mode === 'person' ? cadreFindOn(dfind) && shownN === 0 : F.applied.q.trim() !== '' && rows.length === 0;
  const nobody = (!cut && rows.length === 0) || (mode === 'person' && !total && !secs.some((x) => x.kind === 'group'));
  return (
    <div className="plan duty" data-cadre-duty="">
      <DutyBar d={d} w={w} f={f} none={none} halves={H.bar} />
      {none ? (
        <div className="ui-card empty">
          Δεν έχουν οριστεί υπηρεσίες στελεχών.
          {!state.joined && ' Φτιάξε ομάδες και υπηρεσίες (π.χ. ΑΥΔΜ, Πύλη) στα «Όρια».'}{' '}
          {/* in a total the part «Όρια» is not offered */}
          {!state.joined && (
            <GoLink view="cadre" params={{ cview: 'duty', cpart: 'limits' }}>
              Άνοιξε τα Όρια
            </GoLink>
          )}
        </div>
      ) : (
        <div className="duty__main">
          <div className="duty__grid">
            {/* P-255 h: the first helper did not find how to press a cell */}
            <Writable>
              <p className="mg-hint" data-duty-hint="">
                Πάτησε ένα κελί για να βάλεις υπηρεσία. Για πολλές μέρες: σύρε στη γραμμή, ή πάτησε ένα κελί και μετά Shift +
                κλικ σε άλλο.
              </p>
            </Writable>
            {cut ? (
              <div className="ui-card empty">
                Κανείς δεν ταιριάζει στην αναζήτηση.{' '}
                <Button variant="link" onClick={F.clear}>
                  Βγάλε τα φίλτρα
                </Button>
              </div>
            ) : nobody ? (
              <div className="ui-card empty">
                Δεν υπάρχουν στελέχη στις ομάδες. Βάλε στελέχη σε ομάδα από το μέρος «Ομάδες», ή από τα «Στοιχεία υπηρεσιών» (κλικ στο όνομα).
              </div>
            ) : (
              <MonthGrid
                days={index.days}
                rows={rows}
                todayN={todayNOf(ym, today)}
                half={H.range}
                rowPx={38}
                headLabel={mode === 'person' ? cadreTitle('Στελέχη', dfind, shownN, total) : 'Υπηρεσίες'}
                tailLabels={mode === 'person' ? ['Σ', 'Όριο', 'Μεταφ.'] : ['Σ', 'Κενά']}
                label={'Υπηρεσίες στελεχών ' + monthLabel(ym)}
                menu={ro ? undefined : menu}
                focus={focus}
                dock
              />
            )}
            <DutyLegend />
          </div>
          <DutySide check={check} cfg={cfg} ym={ym} />
        </div>
      )}
      {once.dialog}
      {f.fill && <DutyFillDialog fill={f.fill} ym={ym} onClose={f.closeFill} onApply={f.applyFill} />}
      {f.clr && <DutyClearDialog ids={f.clr} ym={ym} onClose={f.closeClear} onClear={f.clearAuto} />}
      {w.ask && (
        <DutyWhyDialog
          ask={w.ask}
          onClose={() => w.setAsk(null)}
          onSave={(why: string) => {
            const a = w.ask;
            w.setAsk(null);
            if (a) w.assign(a.c, a.svc, a.days, why);
          }}
        />
      )}
    </div>
  );
}
