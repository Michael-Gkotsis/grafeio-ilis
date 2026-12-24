// «Αριθμός | % | Και τα δύο» of a ticked column, with «από» when it is a percentage.
//
// Purpose: `PctPick`; the same choices as the menu of the heading (model/usePctRows.ts).
// Does NOT: decide what can be a percentage (core/tableview/percent/rules.ts) or draw for a column that cannot.
// Owner layer: renderer/pages/tableview.
// Why: a percentage is one press where the data are chosen; «από» takes the «Δύναμη», else the total, unless chosen.
// Covering test: test/tableview-percent-screen.test.ts.
import { defaultOf, pctOffered, rowWhy, totalWhy, usedPct, type PctShow } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { Segmented, Select } from '../../../../shared/ui';
import { setPct } from '../../model/pctEdit';
import { otherCols } from '../../model/usePctRows';
import type { ColActions } from './useColActions';

/** The choice of the column `id`; nothing when it cannot be a percentage in this table. */
export function PctPick({ actions, id, name }: { actions: ColActions; id: string; name: string }) {
  const { state } = useStore();
  const { hand } = actions;
  const texts = actions.texts();
  const t = texts.find((x) => x.id === id);
  if (!t || !pctOffered(t, hand.def.row)) return null;
  const used = usedPct(hand.def, texts, hand.allOffices).find(([col]) => col === id)?.[1];
  const usual = used?.of ?? defaultOf(hand.def, t);
  // why only when needed: the list of other columns is long, and a number by itself needs no «από»
  const others = used || !usual ? otherCols(state, hand, id) : [];
  const start = usual ?? (others[0] ? { col: others[0].id } : null);
  if (!start) return null;
  const show = (v: string) =>
    hand.change((d) => setPct(d, id, v === 'num' ? undefined : { show: v as PctShow, of: start }), true);
  const of = (v: string) =>
    used &&
    hand.change(
      (d) =>
        setPct(d, id, { show: used.show, of: v.startsWith('col:') ? { col: v.slice(4) } : (v as 'row' | 'total') }),
      true,
    );
  const value = used ? (typeof used.of === 'object' ? 'col:' + used.of.col : used.of) : '';
  const rowOk = !rowWhy(t, hand.def.row) && texts.some((x) => x.id === 'str.total');
  return (
    <div className="tv__pctpick">
      <Segmented
        small
        label={'Δείξε το ως: ' + name}
        value={used?.show ?? 'num'}
        onChange={show}
        items={[
          { value: 'num', label: 'Αριθμός' },
          { value: 'pct', label: '%' },
          { value: 'both', label: 'Και τα δύο' },
        ]}
      />
      {used && (
        <div className="tv__of">
          <span aria-hidden="true">από</span>
          <Select aria-label={'Ποσοστό από: ' + name} value={value} onChange={(e) => of(e.target.value)}>
            {rowOk && <option value="row">Δύναμη</option>}
            {!totalWhy(t, hand.def) && <option value="total">Σύνολο στήλης</option>}
            {others.map((c) => (
              <option key={c.id} value={'col:' + c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      )}
    </div>
  );
}
