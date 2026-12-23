// The line under the bar while the table compares: the things as chips, «+ Πρόσθεσε…», «Διαφορά» and «Πίνακας | Γράφημα».
//
// Purpose: `CompareLine`.
// Does NOT: change the table itself (model/useCompare.ts).
// Owner layer: renderer/pages/tableview.
// Why: what is compared stays in sight, and one press takes a thing out.
// Covering test: test/tableview-compare-screen.test.ts.
import { chipsOf, keysOf, kindOfDef } from '../model/compare';
import { focusSoon } from '../model/tableFocus';
import { useCompare } from '../model/useCompare';
import type { TableviewModel } from '../model/useTableview';
import type { Shown } from '../model/useTable';
import { ChartSwitch } from './chart/ChartSwitch';

const find = (sel: string) => document.querySelectorAll<HTMLElement>(sel);

/** The line; nothing when the table compares nothing. */
export function CompareLine({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  const cmp = useCompare(m);
  if (!kindOfDef(m.def)) return null;
  const chips = chipsOf(cmp.ctx, m.def);
  const drop = (key: string, at: number) => {
    cmp.drop(key);
    // the focus goes to the chip that took this place; with no comparison left, to the button that starts one
    focusSoon(() => {
      const left = find('.tv__cmp-x');
      return left[Math.min(at, left.length - 1)] ?? find('[data-tool="compare"]')[0];
    });
  };
  return (
    <div className="tv__cmp">
      <span className="tv__cmp-lbl">Συγκρίνονται</span>
      {chips.map((c, i) => (
        <span key={c.key} className="tv__cmp-chip">
          {c.label}
          <button
            type="button"
            className="tv__cmp-x"
            aria-label={'Βγάλε «' + c.label + '» από τη σύγκριση'}
            onClick={() => drop(c.key, i)}
          >
            ×
          </button>
        </span>
      ))}
      <button type="button" className="tv__link" onClick={() => m.open({ k: 'setup', tab: 'compare' })}>
        + Πρόσθεσε…
      </button>
      {keysOf(m.def).length === 2 && (
        <label className="tv__tick tv__cmp-diff">
          <input type="checkbox" checked={!!m.def.cmp?.diff} onChange={(e) => cmp.diff(e.target.checked)} />
          <span>Διαφορά</span>
        </label>
      )}
      <ChartSwitch m={m} shown={shown} />
    </div>
  );
}
