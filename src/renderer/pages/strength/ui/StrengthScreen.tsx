// Screen «Δύναμη»: one KPI strip that adds up (Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη) and the groups below it.
// Purpose: `StrengthScreen`, route `strength`. The switch «Στρατιώτες / Στελέχη / Όλοι» (route param `svWho`, PA.3) picks the
//   body: the soldiers' groups (the default, as the page always was), `CadreView` or `AllView`.
// Does NOT: hold state (model/useStrength.ts) or the filter rules (model/view.ts). Computes nothing for the cadre in the
//   default view: the cadre views are separate components that run their own hooks only when mounted.
// Owner layer: renderer/pages/strength. Why: moved from screens/other.ts (Phase 6); htm became TSX with the same
//   text nodes, keys and hook order; U12 gave it its own `strength__*` look.
// Covering test: test/screens-main.test.ts, test/strength-page-view.test.ts, test/screens-strength-who.test.ts.
import { Writable, useHkaiGap, useScope, useStore } from '../../../shared/model';
import { UnitSumButton } from '../../../features/unit-sum';
import { Button, Card, DateBar, PageHeader } from '../../../shared/ui';
import { DOW_FULL, dmy, parseD } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { isShown } from '../../../shared/lib/shown';
import { strengthShows } from '../model/plain';
import { useStrength } from '../model/useStrength';
import { StrengthKpis } from './StrengthKpis';
import { SvRows } from './SvRows';
import { AllView } from './AllView';
import { CadreView } from './CadreView';
import { SexSwitch, sexWord } from './SexSwitch';
import { StrengthBar } from './StrengthBar';
import { EssoSplit } from '../../../features/esso-split';
import { SplitTable } from './SplitTable';
import { StrengthOfficeRow } from '../../../widgets/office-row';
import { StrengthOffices } from './StrengthOffices';
import { WhoSwitch } from './WhoSwitch';

/** The «Δύναμη» page: counters, the sum line, search and platoon filter, and the cards with their groups. */
export function StrengthScreen() {
  const s = useStrength();
  const { state } = useStore();
  const { v, date, today, tomorrow, cat, q, setQ, dq, unit, setUnit, units, filtering, nav, who, sex } = s;
  const hkGap = useHkaiGap(state, date);
  const { all, root } = useScope();
  const shows = strengthShows(state.settings);
  const day = DOW_FULL[parseD(date).getDay()] + ' ' + dmy(date);
  const cadreOnly = who === 'cadre';
  const hasSex = who !== 'soldiers' && (state.cadreList || []).some((c) => c.active && c.sex);
  const find = { q: dq, cat, sex: who === 'soldiers' ? ('' as const) : sex };
  return (
    <div className="strength-page">
      <PageHeader
        title="Δύναμη"
        sub={
          cadreOnly
            ? 'Στελέχη · ' +
              day +
              ' στις ' +
              v.time +
              (shows.hkai ? ' · ίδια νούμερα με τις γραμμές στελεχών της ' + HK() : '')
            : day + ' στις ' + v.time + (date === today ? ' · όποιος γύρισε ως τώρα είναι παρών' : '')
        }
      >
        <div className="page-head__acts">
          {s.sides === 'all' && (
            <WhoSwitch who={who} onPick={(w) => nav.set({ svWho: w === 'soldiers' ? undefined : w })} />
          )}
          {!cadreOnly && <EssoSplit E={s.E} />}
          {all && !root && <UnitSumButton date={date} />}
          <Writable order>
            <Button
              onClick={() => nav.declare({ cat: 'kol', from: date, to: date })}
              data-tip={shows.guard ? 'Κωλυόμενος: υπηρεσία εκτός δικών μας, π.χ. ΣΤΕΠ' : 'Κωλυόμενος, π.χ. ΣΤΕΠ'}
            >
              + Δήλωσε κατάσταση
            </Button>
          </Writable>
          {isShown(state.settings, 'hkai') && (
            <Button variant="outline" onClick={() => nav.go('hkai', { hkaiDate: date })}>
              Άνοιξε την {HK()}
            </Button>
          )}
        </div>
      </PageHeader>
      <StrengthOfficeRow date={date} who={nav.params.svWho} />
      <DateBar
        value={date}
        onChange={(d: string) => nav.set({ strengthDate: d })}
        days={[today, tomorrow]}
        note={(d: string) => (d === date ? 'στις ' + v.time : null)}
      />
      {s.line && <p className="esplit__line">{s.line}</p>}
      {who === 'soldiers' && <StrengthKpis v={v} cat={cat} onPick={s.pick} subs={s.subs} />}
      {who === 'soldiers' && s.table && <SplitTable rows={s.table.rows} guests={s.table.guests} />}
      {who === 'soldiers' && shows.hkai && hkGap && <p className="note strength__hkgap">{hkGap}</p>}
      <StrengthOffices date={date} v={v} who={who} />
      <StrengthBar
        q={q}
        setQ={setQ}
        unit={unit}
        setUnit={setUnit}
        units={cadreOnly || all ? [] : units}
        parts={[cat && v.cats[cat].label, !cadreOnly && unit, who !== 'soldiers' && sex && sexWord(sex), dq.trim() && '«' + dq.trim() + '»']}
        onClear={s.clear}
        extra={hasSex && <SexSwitch sex={sex} onPick={s.setSex} />}
      />
      {cadreOnly && <CadreView date={date} find={find} onPick={s.pick} />}
      {who === 'all' && <AllView date={date} v={v} vis={s.vis} find={find} onPick={s.pick} ids={s.ids} filtering={filtering} subs={s.subs} />}
      {who === 'soldiers' && (
        <div className="strength__groups">
          {s.vis.map((g) => (
            <div key={g.cat} className={'strength__cell strength__cell--' + g.cat}>
              <Card
                title={g.label + ' · ' + g.shown + (filtering ? ' από ' + g.n : '')}
                open={s.isOpen(g.cat)}
                onToggle={() => s.toggle(g.cat)}
                summary={g.groups.length ? g.groups.map((x) => x.label + ' ' + x.rows.length).join(' · ') : 'Κανείς'}
              >
                {g.groups.length ? (
                  g.groups.map((x) => <SvRows key={x.key} g={x} settings={state.settings} onOpen={(id: number) => nav.openPerson(id, s.ids())} />)
                ) : (
                  <div className="empty">{filtering ? 'Κανείς με αυτά τα φίλτρα.' : 'Κανείς.'}</div>
                )}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
