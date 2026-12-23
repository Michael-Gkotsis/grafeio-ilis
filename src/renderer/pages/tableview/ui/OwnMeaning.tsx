// «Τι σημαίνει» of a column the user made.
//
// Purpose: `OwnMeaning` = the user's sentence, the formula in words and a line for each column in it.
// Does NOT: make the words (core/tableview `formulaWords`).
// Owner layer: renderer/pages/tableview.
// Why: an own column has no page with the same number; its meaning is the meaning of its columns.
// Covering test: test/tableview-own-screen.test.ts.
import { type ColDef, colsIn, type TableDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { colOf } from '../model/edit';
import type { TableviewModel } from '../model/useTableview';
import { Panel } from './Panel';
import { colWords } from '../model/shownWords';

/** The panel. */
export function OwnMeaning({ m, def, col }: { m: TableviewModel; def: TableDef; col: ColDef }) {
  const { state } = useStore();
  const own = def.own?.find((c) => c.id === col.id);
  if (!own) return null;
  const used = colsIn(own.f).flatMap((id) => colOf(state, def, id) ?? []);
  return (
    <Panel
      title={col.name}
      // why: beside the table also in a narrow window, else it covers the column it speaks of
      className="tv__panel--setup"
      onClose={m.close}
      foot={
        <Button variant="outline" onClick={() => m.open({ k: 'own', id: col.id })}>
          Άλλαξε τη στήλη…
        </Button>
      }
    >
      {own.say && <p className="tv__means-big">{own.say}</p>}
      <p className={own.say ? 'tv__own-formula' : 'tv__means-big'}>{col.how}</p>
      {used.map((c) => (
        <div key={c.id}>
          <h3 className="tv__phead3">
            <button type="button" className="tv__link" onClick={() => m.open({ k: 'meaning', col: c.id })}>
              {c.name}
            </button>
          </h3>
          <p>{colWords(state.settings, c).means}</p>
        </div>
      ))}
    </Panel>
  );
}
