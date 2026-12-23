// «Τι σημαίνει» of a row the user made.
//
// Purpose: `OwnRowMeaning` = the user's sentence, the formula with the names of the rows and the rows it misses.
// Does NOT: make the words (core/tableview `rowWords`).
// Owner layer: renderer/pages/tableview.
// Why: an own row has no page with the same number; the reader must see which rows it is made of.
// Covering test: test/tableview-own-row-screen.test.ts.
import { OVERLAP_NOTE, rowKeyName, rowNames, rowWords } from '../../../../core/tableview';
import { Button } from '../../../shared/ui';
import { rowWord } from '../model/useOwnRow';
import type { Shown } from '../model/useTable';
import type { TableviewModel } from '../model/useTableview';
import { Panel } from './Panel';

/** The panel. */
export function OwnRowMeaning({ m, shown, id }: { m: TableviewModel; shown: Shown; id: string }) {
  const row = shown.def.ownRows?.find((r) => r.id === id);
  const made = shown.answer.ownRows?.find((r) => r.id === id);
  if (!row || !made) return null;
  const missing = made.missing?.map(rowKeyName) ?? [];
  const formula = rowWords(row, rowNames(made));
  return (
    <Panel
      title={row.name}
      className="tv__panel--setup"
      onClose={m.close}
      foot={
        <Button variant="outline" onClick={() => m.open({ k: 'ownRow', id })}>
          {'Άλλαξε τη ' + rowWord(shown.def.turned) + '…'}
        </Button>
      }
    >
      {row.say && <p className="tv__means-big">{row.say}</p>}
      <p className={row.say ? 'tv__own-formula' : 'tv__means-big'}>{formula}</p>
      {made.overlap && <p className="tv__note">{OVERLAP_NOTE}</p>}
      {missing.length > 0 && <p className="tv__note">Λείπουν από τον πίνακα: {missing.join(', ')}</p>}
    </Panel>
  );
}
