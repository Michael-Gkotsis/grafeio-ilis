// Screen «Οχήματα»: the vehicles of the unit, one card each.
// Purpose: `VehiclesScreen`, route `vehicles`; four counts on top, the table on the left and the card of the selected
//   vehicle on the right.
// Does NOT: hold state (model/useVehicles.tsx), hold the rules (core/assets/vehicles.ts), write the Excel (main) or
//   block the user: every change is one command with one undo.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts, #348, Michael 17/11, phase 5). Same
//   register as the weapons (kind `vehicle`); the «Κατάσταση οχημάτων» section of the ΗΚΑΙ can read it.
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { useCallback, type CSSProperties } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { cx } from '../../../shared/lib/cx';
import { Button, Icon, PageHeader, VirtualList, useViewportHeight } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { useVehicles, type VehicleFilter, type VehiclesModel } from '../model/useVehicles';
import { VehicleCard } from './VehicleCard';
import { VehicleDialogs } from './VehicleDialogs';
import { VEHICLE_MIN_W, VEHICLE_GRID, VehicleTableRow } from './VehicleRow';

const ROW_H = 40;
const HEAD_H = 36;

/** One of the four counts: a button that turns its filter on or off. */
function Kpi(p: { m: VehiclesModel; f: VehicleFilter; label: string; n: number; tone?: string; tip?: string }) {
  const { m, f, label, n, tone, tip } = p;
  return (
    <button
      type="button"
      className={cx('kpi kpi--sv', tone && n > 0 && 'kpi--' + tone)}
      aria-pressed={m.filter === f && f !== ''}
      data-tip={tip}
      onClick={() => m.setFilter(m.filter === f ? '' : f)}
    >
      <span className="kpi__l">{label}</span>
      <span className="kpi__n">{n}</span>
    </button>
  );
}

/** The table, or the empty text. */
function Table({ m }: { m: VehiclesModel }) {
  const height = useViewportHeight(420);
  const { state, today, cfg, sel } = m;
  const renderRow = useCallback(
    (r: AssetRow, i: number, style: CSSProperties) => (
      <VehicleTableRow
        key={r.key}
        row={r}
        index={i}
        style={style}
        selected={sel === r.key}
        state={state}
        today={today}
        warnDays={cfg.warnDays}
        onSelect={m.setSel}
      />
    ),
    [sel, state, cfg, today],
  );
  if (m.rows.length === 0)
    return (
      <div className="ui-card empty">
        {m.vrows.length === 0 ? 'Δεν υπάρχει ακόμα όχημα. Πάτα «+ Νέο όχημα…».' : 'Κανένα όχημα δεν ταιριάζει.'}
        {m.vrows.length > 0 && (
          <>
            {' '}
            <Button variant="link" onClick={m.clear}>
              Καθάρισε αναζήτηση και φίλτρα
            </Button>
          </>
        )}
      </div>
    );
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div className="ptable mit__table" role="table" aria-rowcount={m.rows.length}>
      <VirtualList
        className="mit__body"
        items={m.rows}
        rowHeight={ROW_H}
        height={height}
        headHeight={HEAD_H}
        minWidth={VEHICLE_MIN_W}
        resetKey={m.cat + '|' + m.filter + '|' + m.dq}
        head={
          // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
          // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
          <div className="ptable__head mit__head" role="row" style={{ gridTemplateColumns: VEHICLE_GRID }}>
            <span>Είδος</span>
            <span>Πινακίδα</span>
            <span>Οδηγός</span>
            <span data-tip="Στα ερπυστριοφόρα μετρά ώρες κινητήρα («ώρ.»): αλλάζει από Ρυθμίσεις › Μητρώο οπλισμού και υλικού">
              Χλμ
            </span>
            <span>Κατάσταση</span>
          </div>
        }
        renderRow={renderRow}
      />
    </div>
  );
}

/** Category chips, search and count. */
function Toolbar({ m }: { m: VehiclesModel }) {
  const n = m.rows.length;
  return (
    <div className="toolbar">
      {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables */}
      <div className="filters mit__chips" role="group" aria-label="Κατηγορίες οχημάτων">
        <button type="button" className="ui-chip ui-chip--sm" aria-pressed={!m.cat} onClick={() => m.setCat('')}>
          Όλα
        </button>
        {m.vcats.map((c) => (
          <button
            key={c.id}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={m.cat === c.id}
            onClick={() => m.setCat(c.id)}
          >
            {c.name}
            <span className="cnt">{m.vrows.filter((r) => r.a.cat === c.id).length}</span>
          </button>
        ))}
      </div>
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση οχημάτων"
        placeholder="Πινακίδα, τύπος, οδηγός (χωρίς τόνους)"
        value={m.q}
        onChange={(e) => m.setQ(e.target.value)}
        style={{ maxWidth: '300px' }}
      />
      <span className="toolbar__count">
        {n} {n === 1 ? 'όχημα' : 'οχήματα'}
      </span>
    </div>
  );
}

/** The «Οχήματα» page. */
export function VehiclesScreen() {
  const m = useVehicles();
  const { cur, cfg, today, stats, xl } = m;
  return (
    <div className="veh" data-vehicles="">
      <PageHeader
        title="Οχήματα"
        sub="Κάθε όχημα με την καρτέλα του: συντηρήσεις, χιλιόμετρα, καύσιμα, παρελκόμενα, οδηγός, ακινησία."
      >
        <div className="page-head__acts">
          <Button onClick={() => m.setDlg({ t: 'edit' })}>+ Νέο όχημα…</Button>
          <Button
            variant="outline"
            disabled={xl}
            onClick={() => m.exportXl(false)}
            data-tip="Νέο αρχείο «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»: ένα φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ και ΣΥΝΤΗΡΗΣΕΙΣ"
          >
            Excel
          </Button>
          <Button
            variant="outline"
            disabled={xl}
            onClick={() => m.exportXl(true)}
            data-tip="Προεπισκόπηση εκτύπωσης του ίδιου αρχείου"
          >
            {Icon.print}Εκτύπωση
          </Button>
        </div>
      </PageHeader>
      <div className="kpis kpis--sv veh__kpis">
        <Kpi m={m} f="" label="Σύνολο" n={stats.total} tip="Όλα τα οχήματα του μητρώου" />
        <Kpi
          m={m}
          f="moving"
          label="Σε κίνηση σήμερα"
          n={stats.moving}
          tone="ok"
          tip="Με χιλιόμετρα ή γέμισμα σήμερα"
        />
        <Kpi m={m} f="down" label="Προς επισκευή / ακινησία" n={stats.down} tone="bad" />
        <Kpi
          m={m}
          f="due"
          label={'Συντήρηση σε ' + cfg.warnDays + ' μέρες'}
          n={stats.due}
          tone="warn"
          tip={'Επόμενη συντήρηση σε ' + cfg.warnDays + ' μέρες ή στα χιλιόμετρα, και όσα έχουν περάσει το όριο'}
        />
      </div>
      {m.vcats.length === 0 ? (
        <div className="ui-card empty">
          Δεν υπάρχει κατηγορία οχημάτων στο μητρώο.{' '}
          <Button onClick={m.addCats}>Πρόσθεσε Τροχοφόρα, Ερπυστριοφόρα, Πολιτικού τύπου</Button>
        </div>
      ) : (
        <div>
          <Toolbar m={m} />
          <div className="veh__grid">
            <div className="mit__main">
              <Table m={m} />
              <p className="note mit__hint">
                Η ενότητα «Κατάσταση οχημάτων» της {HK()} μπορεί να γεμίζει από εδώ (Ρυθμίσεις ΗΚΑΙ › Ενότητες › «Από το
                μητρώο οχημάτων»): το έντυπο μένει ίδιο.
              </p>
            </div>
            {cur ? (
              <VehicleCard
                key={cur.key}
                row={cur}
                cfg={cfg}
                today={today}
                onDlg={(t) => m.setDlg({ t, row: cur })}
                onGone={() => m.setSel(null)}
              />
            ) : (
              <aside className="ui-card mit__card mit__card--empty">
                <p className="muted">Διάλεξε ένα όχημα για να δεις την καρτέλα του, τα καύσιμα και τις ενέργειες.</p>
              </aside>
            )}
          </div>
        </div>
      )}
      <VehicleDialogs m={m} />
    </div>
  );
}
