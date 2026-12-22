// «Τι σημαίνει»: the words of one column.
//
// Purpose: `MeaningPanel`.
// Does NOT: make the words (model/words.ts) or change the table.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { PERIOD_LINE, type ColDef } from '../../../../core/tableview';
import { useNav, useStore } from '../../../shared/model';
import { isShown } from '../../../shared/lib/shown';
import { Button } from '../../../shared/ui';
import type { Meaning } from '../model/words';
import { Panel } from './Panel';

/** Props of `MeaningPanel`. */
export interface MeaningPanelProps {
  col: ColDef;
  meaning: Meaning;
  /** «Ποιοι είναι οι 96»: the number of the reference day or of the total, when it has a list. */
  who?: { n: string; open: () => void };
  onClose: () => void;
}

/** «Ο ίδιος αριθμός αλλού»: a link to the other screen, or why there is none. */
function Elsewhere({ col }: { col: ColDef }) {
  const nav = useNav();
  const { state } = useStore();
  const page = col.page;
  if (!('none' in page) && !isShown(state.settings, page.view)) return null;
  return (
    <>
      <h3 className="tv__phead3">Ο ίδιος αριθμός αλλού</h3>
      {'none' in page ? (
        <p>{page.none}</p>
      ) : (
        <p>
          <button type="button" className="tv__link" onClick={() => nav.go(page.view, page.params)}>
            {page.label}
          </button>
        </p>
      )}
    </>
  );
}

/** The panel. */
export function MeaningPanel({ col, meaning, who, onClose }: MeaningPanelProps) {
  const line = meaning.parts.find((p) => p.text === PERIOD_LINE);
  const before = meaning.parts.filter((p) => p !== line);
  return (
    <Panel
      title={col.name}
      onClose={onClose}
      foot={
        who && (
          <Button variant="outline" onClick={who.open}>
            Ποιοι είναι οι {who.n}
          </Button>
        )
      }
    >
      <p className="tv__means-big">{meaning.means}</p>
      {before.map((p, i) => (
        <div key={p.head}>
          <h3 className="tv__phead3">{p.head}</h3>
          <p>{p.text}</p>
          {i === 0 && meaning.example && (
            <p className="tv__example">
              {meaning.example.before}
              <b>{meaning.example.result}</b>
            </p>
          )}
        </div>
      ))}
      {line && (
        <>
          <h3 className="tv__phead3">{line.head}</h3>
          <p>{line.text}</p>
        </>
      )}
      <Elsewhere col={col} />
    </Panel>
  );
}
