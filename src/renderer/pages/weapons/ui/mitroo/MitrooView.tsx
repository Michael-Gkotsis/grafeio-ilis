// The «Μητρώο» tab of «Οπλισμός»: weapons and material in one register.
// Purpose: `MitrooView` shows the categories on the left, the filters and the search on top, the table in the middle
//   and the card of the selected item on the right; it opens the dialogs of features/asset-edit.
// Does NOT: write anything (the dialogs run the commands), show vehicles (page `vehicles`) or hold the state
//   (model/useMitroo.tsx). The main weapon of a person is a «virtual» row from the Δυναμολόγιο; the first change makes it
//   a record. Nothing blocks the user.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts MitrooView, #346, Michael 17/11).
// Covering test: test/screens-assets.test.ts, test/assets.test.ts.
import { useCallback, type CSSProperties } from 'react';
import type { AssetRow } from '../../../../../core/assets/assets';
import { AssetEditDialog, AssignDialog, MaintDialog, StateDialog } from '../../../../features/asset-edit';
import { cx } from '../../../../shared/lib/cx';
import { Button, VirtualList, useViewportHeight } from '../../../../shared/ui';
import { useMitroo, type MitrooModel } from '../../model/useMitroo';
import { AssetCard } from './AssetCard';
import { AssetTableRow } from './AssetRows';
import { WeaponFileButton } from './WeaponFileButton';

const ROW_H = 40;
const HEAD_H = 36;
const BASE_COLS = '60px 76px minmax(110px,1.4fr) minmax(116px,1fr) 112px 96px';
const BASE_MIN = 580;
const FIELD_W = 100;

/** The filter chips. */
function Chips({ m }: { m: MitrooModel }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div className="filters mit__chips" role="group" aria-label="Φίλτρα μητρώου">
      {m.chips.map(([k, l, tip]) => (
        <button
          key={k}
          type="button"
          className={cx(
            'ui-chip ui-chip--sm',
            (k === 'due' || k === 'writeoff' || k === 'repair') && (m.fcounts[k] || 0) > 0 && 'ui-chip--warn',
          )}
          aria-pressed={m.filter === k}
          data-tip={tip}
          onClick={() => m.setFilter(k)}
        >
          {l}
          <span className="cnt">{m.fcounts[k] || 0}</span>
        </button>
      ))}
    </div>
  );
}

/** Search, «+ Νέο…», Excel and print. */
function Toolbar({ m }: { m: MitrooModel }) {
  const n = m.rows.length;
  const { xl } = m;
  return (
    <div className="toolbar">
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση στο μητρώο"
        placeholder="Αριθμός, τύπος, κάτοχος ή θέση (χωρίς τόνους)"
        value={m.q}
        onChange={(e) => m.setQ(e.target.value)}
      />
      <Button onClick={() => m.setDlg({ t: 'edit' })}>+ Νέο…</Button>
      <Button
        variant="outline"
        disabled={xl}
        onClick={() => m.exportXl(false)}
        data-tip="Νέο αρχείο «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ»: ένα φύλλο ανά τύπο όπλου, ένα ανά κατηγορία υλικού και ΣΥΝΟΛΑ. Βγάζει ό,τι φαίνεται (κατηγορία, φίλτρο, αναζήτηση)."
      >
        Excel
      </Button>
      <WeaponFileButton />
      <Button
        variant="outline"
        disabled={xl}
        onClick={() => m.exportXl(true)}
        data-tip="Προεπισκόπηση εκτύπωσης του ίδιου αρχείου"
      >
        Εκτύπωση
      </Button>
      <span className="toolbar__count">
        {n} {n === 1 ? 'είδος' : 'είδη'}
      </span>
    </div>
  );
}

/** The categories on the left. */
function Cats({ m }: { m: MitrooModel }) {
  return (
    <nav className="mit__cats ui-card" aria-label="Κατηγορίες">
      <button
        type="button"
        className={cx('mit__cat', !m.cat && 'is-on')}
        aria-pressed={!m.cat}
        onClick={() => m.setCat('')}
      >
        <span>Όλες</span>
        <b>{m.total}</b>
      </button>
      {m.kinds.map((c, i) => (
        <button
          key={c.id}
          type="button"
          className={cx(
            'mit__cat',
            m.cat === c.id && 'is-on',
            i > 0 && m.kinds[i - 1].kind !== c.kind && 'mit__cat--gap',
          )}
          aria-pressed={m.cat === c.id}
          onClick={() => m.setCat(c.id)}
        >
          <span>{c.name}</span>
          <b>{m.counts.get(c.id) || 0}</b>
        </button>
      ))}
      <button
        type="button"
        className="mit__cat mit__cat--link"
        onClick={() => m.nav.go('templates', { tab: 'assets' })}
        data-tip="Κατηγορίες, τύποι, πεδία και λέξεις θέσης: Ρυθμίσεις › Μητρώο οπλισμού και υλικού"
      >
        Κατηγορία…
      </button>
    </nav>
  );
}

/** The table, or the empty text. */
function Table({ m }: { m: MitrooModel }) {
  const height = useViewportHeight(410);
  const { fields, cfg, today, state, sel } = m;
  const grid = BASE_COLS + fields.map(() => ' minmax(90px,.9fr)').join('');
  const renderRow = useCallback(
    (r: AssetRow, i: number, style: CSSProperties) => (
      <AssetTableRow
        key={r.key}
        row={r}
        index={i}
        style={style}
        grid={grid}
        selected={sel === r.key}
        state={state}
        cfg={cfg}
        today={today}
        fields={fields}
        onSelect={m.setSel}
      />
    ),
    [sel, state, grid, cfg, today, fields],
  );
  if (m.rows.length === 0)
    return (
      <div className="ui-card empty">
        {m.all.length === 0 ? (
          'Το μητρώο είναι άδειο. Τα όπλα που γράφεις στην καρτέλα «Όπλα» εμφανίζονται εδώ μόνα τους· για υλικό πάτα «+ Νέο…».'
        ) : (
          <>
            Κανένα είδος δεν ταιριάζει.{' '}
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
        minWidth={BASE_MIN + fields.length * FIELD_W}
        resetKey={m.cat + '|' + m.filter + '|' + m.dq}
        head={
          // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
          // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
          <div className="ptable__head mit__head" role="row" style={{ gridTemplateColumns: grid }}>
            <span>Τύπος</span>
            <span>Αριθμός</span>
            <span>Χρεωμένο σε</span>
            <span>Θέση</span>
            <span>Κατάσταση</span>
            <span>Επόμ. συντ.</span>
            {fields.map((f) => (
              <span key={f.id}>{f.name}</span>
            ))}
          </div>
        }
        renderRow={renderRow}
      />
    </div>
  );
}

/** The open dialog, if any. */
function Dialogs({ m }: { m: MitrooModel }) {
  const { dlg, setDlg, cfg, all, cat, setSel } = m;
  const close = () => setDlg(null);
  if (!dlg) return null;
  if (dlg.t === 'edit')
    return <AssetEditDialog row={dlg.row} all={all} cfg={cfg} defCat={cat} onClose={close} onSaved={setSel} />;
  if (!dlg.row) return null;
  if (dlg.t === 'maint') return <MaintDialog row={dlg.row} onClose={close} />;
  if (dlg.t === 'assign') return <AssignDialog row={dlg.row} onClose={close} />;
  return <StateDialog row={dlg.row} mode={dlg.t} onClose={close} />;
}

/** The tab. */
export function MitrooView() {
  const m = useMitroo();
  const { cur, cfg, today } = m;
  return (
    <div className="mit" data-mitroo="">
      <Chips m={m} />
      <Toolbar m={m} />
      <div className="mit__grid">
        <Cats m={m} />
        <div className="mit__main">
          <Table m={m} />
          <p className="note mit__hint">
            Ο αριθμός όπλου ενός στρατιώτη ή στελέχους (καρτέλα «Όπλα») είναι το ίδιο όπλο: φαίνεται εδώ από το
            Δυναμολόγιο και γίνεται εγγραφή του μητρώου όταν το αλλάξεις (συντήρηση, κατάσταση, παρατηρήσεις…).
          </p>
        </div>
        {cur ? (
          <AssetCard
            key={cur.key}
            row={cur}
            all={m.all}
            cfg={cfg}
            today={today}
            onDlg={(t) => m.setDlg({ t, row: cur })}
          />
        ) : (
          <aside className="ui-card mit__card mit__card--empty">
            <p className="muted">Διάλεξε ένα είδος για να δεις την καρτέλα του, το ιστορικό και τις ενέργειες.</p>
          </aside>
        )}
      </div>
      <Dialogs m={m} />
    </div>
  );
}
