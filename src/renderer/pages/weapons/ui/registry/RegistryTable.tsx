// The table of the registry tabs «Μητρώο όπλων» and «Υλικό».
// Purpose: `RegistryTable` draws the rows (34 px, with a tick box) for weapons or for material, or the text that says why
//   there are none.
// Does NOT: hold state (model/useRegistry.tsx) or write anything.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #346, #382).
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, type CSSProperties } from 'react';
import type { AssetRow } from '../../../../../core/assets/assets';
import { Button, VirtualList, useViewportHeight } from '../../../../shared/ui';
import { HEAD_H, ROW_H, type RegistryModel } from '../../model/useRegistry';
import { AssetTableRow } from './AssetRows';

const WEAPON_GRID = '34px 70px 92px minmax(110px,1.5fr) minmax(100px,1fr) 130px 84px';
const MATERIAL_GRID = '34px 100px minmax(110px,1.4fr) 96px 52px minmax(100px,1.2fr) minmax(90px,1fr) 130px';

/** The text under an empty table. */
export function Empty({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  if (m.mine.length === 0)
    return (
      <div className="ui-card empty">
        {weapon
          ? 'Το μητρώο είναι άδειο. Τα όπλα που γράφεις στην καρτέλα «Όπλα ανά άτομο» εμφανίζονται εδώ μόνα τους· για άλλα όπλα πάτα «+ Νέο όπλο».'
          : 'Δεν υπάρχει υλικό ακόμα. Πάτα «+ Νέο υλικό».'}
      </div>
    );
  return (
    <div className="ui-card empty">
      Κανένα είδος δεν ταιριάζει.{' '}
      <Button variant="link" onClick={m.clear}>
        Καθάρισε αναζήτηση και φίλτρα
      </Button>
    </div>
  );
}

/** The head row. */
function Head({ weapon, grid, allOn, onAll }: { weapon: boolean; grid: string; allOn: boolean; onAll: () => void }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
    <div className="ptable__head op__head" role="row" style={{ gridTemplateColumns: grid }}>
      <span className="op__chk">
        <input type="checkbox" checked={allOn} aria-label="Επιλογή όλων" onChange={onAll} />
      </span>
      {weapon ? (
        <>
          <span>Τύπος</span>
          <span>Αριθμός</span>
          <span>Χρεωμένο σε</span>
          <span>Θέση</span>
          <span>Κατάσταση</span>
          <span>Επόμ. συντ.</span>
        </>
      ) : (
        <>
          <span>Κατηγορία</span>
          <span>Είδος</span>
          <span>Σειριακός</span>
          <span>Ποσ.</span>
          <span>Χρεωμένο σε</span>
          <span>Θέση</span>
          <span>Κατάσταση</span>
        </>
      )}
    </div>
  );
}

/** The table, or the empty text. */
export function RegistryTable({ m }: { m: RegistryModel }) {
  const height = useViewportHeight(300);
  const weapon = m.mode === 'weapon';
  const grid = weapon ? WEAPON_GRID : MATERIAL_GRID;
  const { state, cfg, today, sel, chk, toggle, setSel, rows } = m;
  const renderRow = useCallback(
    (r: AssetRow, i: number, style: CSSProperties) => (
      <AssetTableRow
        key={r.key}
        row={r}
        index={i}
        style={style}
        grid={grid}
        selected={sel === r.key}
        checked={chk.has(r.key)}
        weapon={weapon}
        state={state}
        cfg={cfg}
        today={today}
        onSelect={setSel}
        onToggle={toggle}
      />
    ),
    [sel, chk, state, grid, cfg, today, weapon, toggle],
  );
  if (rows.length === 0) return <Empty m={m} />;
  const allOn = rows.every((r) => chk.has(r.key));
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div className="ptable op__table" role="table" aria-rowcount={rows.length}>
      <VirtualList
        className="op__body"
        scrollRef={m.body}
        items={rows}
        rowHeight={ROW_H}
        height={height}
        headHeight={HEAD_H}
        minWidth={weapon ? 640 : 708}
        resetKey={m.mode + '|' + m.cat + '|' + m.filter + '|' + m.dq + '|' + m.types.join(',')}
        head={
          <Head
            weapon={weapon}
            grid={grid}
            allOn={allOn}
            onAll={() => m.setChk(allOn ? new Set() : new Set(rows.map((r) => r.key)))}
          />
        }
        renderRow={renderRow}
      />
    </div>
  );
}
