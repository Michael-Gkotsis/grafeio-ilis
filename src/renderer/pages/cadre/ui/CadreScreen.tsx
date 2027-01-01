// Screen «Στελέχη» (Michael, 17/10): their own card in the menu, apart from the «Δυναμολόγιο» of the soldiers.
// Purpose: `CadreScreen`, route `cadre`. Their statuses are the columns of the ΗΚΑΙ (obstructed, absent) and feed it as
//   before.
// Does NOT: hold state (model/useCadre.ts), the rules (model/view.ts) or the member's card (a side card of the Shell).
// Owner layer: renderer/pages/cadre. Why: moved verbatim from screens/cadre.ts (Phase 6); htm became TSX with the same
//   markup, text nodes, keys and hook order.
// Covering test: test/screens-main.test.ts, test/layout-fit.test.ts, test/cadre-page-view.test.ts.
import { OfficeRow, cadreCounts } from '../../../widgets/office-row';
import type { ChangeEvent } from 'react';
import type { Sig } from '../../../../shared/sigs';
import { CADRE_FILTERS } from '../../../../shared/cadre';
import { dayName } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { CadreDialog, StatusDialog } from '../../../features/cadre-edit';
import { NewRanks, newRanksSection } from '../../../features/new-ranks';
import { useOwnMenu } from '../../../features/own-fields';
import { cx } from '../../../shared/lib/cx';
import {
  ActiveFilter,
  Button,
  MoreMenu,
  type MoreSection,
  PageHeader,
  Select,
  Strip,
  Tabs,
  type ValueEvent,
} from '../../../shared/ui';
import { SigsMenu } from '../../../widgets/export';
import { pickTab, shownTabs } from '../../../shared/lib/shown';
import { useStore, Writable } from '../../../shared/model';
import { cadreTabs } from '../model/view';
import { useCadre } from '../model/useCadre';
import { useMeasuresCount } from '../model/useMeasuresCount';
import { cadreRow } from './CadreRow';
import { CadreEmpty } from './CadreEmpty';
import { ownDialogs, ownHeadCells, ownReadMenu, ownRows, ownSelect } from './CadreOwn';
import { CadreAltView } from './CadreAltView';
import { cadreShows } from '../model/cadreShows';

type CadreModel = ReturnType<typeof useCadre>;

/** «Φέρε τα στελέχη από Excel…»: Ρυθμίσεις › Αρχεία Excel starts the import of the cadre file (the one reader, `srcGo`). */
const bringCadre = (nav: CadreModel['nav']) => nav.go('templates', { tab: 'files', srcGo: 'cadres' });

/** The header row of the roster table: the shown day (`dateLbl`, empty for today), the leave columns of `year` and, in «Όλη η Μονάδα», «Λόχος/Ίλη». */
function rosterHead(m: CadreModel) {
  const { dateLbl, year, lvCols, withOffice, subHead, own } = m;
  return (
    <>
      {/* biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, the header row is not focusable */}
      {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="row" as before */}
      <div className="ptable__head" role="row" style={own.table.row}>
        <span />
        <span>Α/Α</span>
        <span>Βαθμός</span>
        <span>Ο/Σ</span>
        <span>Επίθετο</span>
        <span>Όνομα</span>
        <span>ΑΜ</span>
        <span>Τηλέφωνο</span>
        <span>Θέση</span>
        {ownHeadCells(m)}
        {withOffice && <span>{subHead}</span>}
        <span>{'Κατάσταση' + (dateLbl ? ' · ' + dateLbl : '')}</span>
        {lvCols.map((q) => (
          <span key={q.id} className="cadre-lv" data-tip={q.name + ': μένουν από όσες δικαιούται το ' + year}>
            {q.short}
          </span>
        ))}
        <span className="cadre-lv" data-tip="Απαλλαγές που μένουν">
          Απαλλ.
        </span>
        {!withOffice && <span />}
      </div>
    </>
  );
}

// The «⋯» menu: bring people, the ranks of 2027, own fields, the papers
function menuSections(m: CadreModel, own: ReturnType<typeof useOwnMenu>): MoreSection[] {
  const { xl, all, exportXl, xlLv, exportLeave, nav } = m;
  return [
    {
      key: 'bring',
      title: 'Φέρε άτομα',
      rows: [
        {
          key: 'import',
          label: 'Φέρε τα στελέχη από Excel…',
          tip: 'Από το Excel των στελεχών: οι στήλες βρίσκονται από τις επικεφαλίδες τους (Ρυθμίσεις › Αρχεία Excel › Στελέχη)',
          onClick: () => bringCadre(nav),
        },
      ],
    },
    newRanksSection(() => nav.set({ ranks: '1' })),
    ownRows(m, own.section),
    {
      key: 'paper',
      title: 'Τα χαρτιά των στελεχών',
      rows: [
        {
          key: 'xl',
          label: xl ? 'Δημιουργία…' : 'Αποθήκευση σε Excel',
          disabled: xl || !all.length,
          why: !all.length ? 'Δεν υπάρχουν στελέχη' : undefined,
          tip: 'Ένα Excel: στελέχη με την κατάσταση της μέρας, όλες οι καταστάσεις από τη μέρα αυτή και μετά, εκτός δύναμης',
          onClick: () => exportXl(),
        },
        {
          key: 'leave',
          label: xlLv ? 'Δημιουργία…' : 'Άδειες σε Excel',
          disabled: xlLv || !all.length,
          why: !all.length ? 'Δεν υπάρχουν στελέχη' : undefined,
          tip: 'Νέο Excel: πόσες μέρες άδειας και απαλλαγές μένουν σε κάθε στέλεχος',
          onClick: exportLeave,
        },
      ],
    },
  ];
}

/** The «Στελέχη» page: header with the exports, search and day, filter chips and the roster table. */
export function CadreScreen() {
  const m = useCadre();
  const { today, q, setQ, filter, date, days, edit, setEdit, stFor, setStFor, xl, all, counts, rows, active } = m;
  const { setFilter, clear, dateLbl, exportXl, sub, parts, nav } = m;
  // three views (Michael 17/11): the list, the monthly leave plan and the duties of the cadre; the choice stays like the
  // other screens (nav param `cview`); a hidden tab opens the first shown one (main #421)
  const st = useStore().state.settings;
  const { hkai } = cadreShows(st);
  const own = useOwnMenu('c', nav.params, nav.set);
  const measuresN = useMeasuresCount(); // the number in the last tab (PA.4)
  // the benefit measures are the own lists of each office: no tab for them in a total of several offices
  const total = !!useStore().state.joined;
  const asked = nav.params.cview;
  const view: string = pickTab(
    st,
    'cadre',
    asked === 'plan' || asked === 'duty' || (asked === 'measures' && !total) ? asked : 'list',
  );
  const tabs = (
    <>
      <OfficeRow count={cadreCounts} />
      <Tabs
        value={view}
        onChange={(v: string) => nav.set({ cview: v === 'list' ? undefined : v })}
        items={shownTabs(st, 'cadre', cadreTabs(measuresN)).filter((t) => !total || t.value !== 'measures')}
      />
    </>
  );
  // «Νέοι βαθμοί 2027» (route param `ranks`, from «⋯», «Σήμερα» and Ctrl+K) opens over any tab
  const ranks = nav.params.ranks === '1' && (
    <Writable>
      <NewRanks onClose={() => nav.set({ ranks: undefined })} />
    </Writable>
  );
  if (view !== 'list')
    return (
      <>
        <CadreAltView view={view} tabs={tabs} />
        {ranks}
      </>
    );
  return (
    <div>
      <PageHeader title="Στελέχη" sub={sub}>
        <Writable order>
          <Button onClick={() => setEdit({ hk: 'Λοχίες' })}>+ Νέο στέλεχος</Button>
        </Writable>
        <Writable>
        {m.hp.node}
        <SigsMenu
          form="cadre"
          date={date}
          label="τα Στελέχη"
          print={false}
          disabled={xl || !all.length}
          headId={m.hp.headId}
          go={(_: boolean, sigs?: Sig[], hid?: string) => exportXl(sigs, hid)}
        />
        <MoreMenu sections={menuSections(m, own)} />
        {own.windows}
        </Writable>
        {m.readOnly && ownReadMenu(m)}
        {ownDialogs(m)}
      </PageHeader>
      {tabs}
      <div className="toolbar">
        <input
          type="search"
          className="ui-input"
          aria-label="Αναζήτηση στα στελέχη"
          placeholder="Γράψε επώνυμο…"
          value={q}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
        />
        <Select
          className="ui-select"
          aria-label="Καταστάσεις στην ημερομηνία"
          data-tip="Η κατάσταση αυτής της μέρας, και στο Excel"
          value={date}
          onChange={(e: ValueEvent) => nav.set({ cdate: e.target.value === today ? undefined : e.target.value })}
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {dayName(d, today)}
            </option>
          ))}
        </Select>
        {ownSelect(m)}
      </div>
      <div className="filters">
        <Strip role="group" aria-label="Γρήγορα φίλτρα">
          {CADRE_FILTERS.map(([k, l]) => (
            <button
              key={k}
              type="button"
              className="ui-chip"
              aria-pressed={filter === k}
              data-tip={
                hkai && (k === 'kol' || k === 'apo')
                  ? 'Στην ' + HK() + ' ' + (dateLbl ? dateLbl.toLowerCase() : 'σήμερα')
                  : undefined
              }
              onClick={() => setFilter(filter === k && k !== 'all' ? 'all' : k)}
            >
              {l}
              <span className="cnt">{counts[k] || 0}</span>
            </button>
          ))}
        </Strip>
        <ActiveFilter parts={parts} onClear={clear} />
        <span className="toolbar__count">
          {rows.length} από {filter === 'inactive' ? counts.inactive || 0 : active}
        </span>
      </div>
      {rows.length === 0 ? (
        <CadreEmpty none={!all.length} clear={clear} bring={() => bringCadre(nav)} onNew={() => setEdit({ hk: 'Λοχίες' })} />
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="table" as before
        <div className="ptable ptable--roster" role="table" aria-rowcount={rows.length}>
          <div style={{ overflowX: 'auto' }}>
            <div className={cx(m.own.table.cls, m.withOffice && 'cadre-tbl--all')} style={m.own.table.style}>
              {rosterHead(m)}
              {rows.map((c, i) => cadreRow(c, i, m))}
            </div>
          </div>
        </div>
      )}
      {ranks}
      {edit && <CadreDialog c={edit} onClose={() => setEdit(null)} />}
      {stFor && <StatusDialog c={stFor.c} abs={stFor.abs} onClose={() => setStFor(null)} />}
    </div>
  );
}
