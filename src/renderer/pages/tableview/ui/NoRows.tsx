// The table with no line left: why, each condition as a chip with «×», and the way back.
//
// Purpose: `NoRows`.
// Does NOT: change the definition itself (model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { useEffect, useRef } from 'react';
import { THINGS } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { condWords, type FilterKind, toConds } from '../../../features/table-conds';
import { setRows, setWho, showAll } from '../model/edit';
import type { Shown } from '../model/useTable';
import type { TableviewModel } from '../model/useTableview';

const KINDS: FilterKind[] = ['who', 'rows'];

/** The text and the chips. */
export function NoRows({ m, shown }: { m: TableviewModel; shown: Shown }) {
  const { state } = useStore();
  const back = useRef<HTMLDivElement>(null);
  // the last row left: the control that had the focus is gone
  useEffect(() => {
    if (document.activeElement === document.body) back.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);
  const person = shown.def.row.by === 'person';
  const filtered = !!(shown.def.who || shown.def.rows);
  const row = shown.def.row;
  const none = person
    ? 'Κανένας στρατιώτης με αυτά τα φίλτρα'
    : row.by === 'thing'
      ? 'Δεν βρέθηκαν ' + THINGS[row.of].many + ' με αυτά τα φίλτρα'
      : 'Καμία γραμμή με αυτά τα φίλτρα';
  const chips = KINDS.flatMap((kind) =>
    m.setup.lines(kind).flatMap((g, i) =>
      g.flatMap((line, j) => {
        const cond = toConds(state, [[line]], shown.def.row)[0]?.[0];
        return cond ? [{ kind, i, j, text: condWords(state, cond, shown.answer.ref, shown.def) }] : [];
      }),
    ),
  );
  const drop = (kind: FilterKind, i: number, j: number) =>
    m.setup.setLines(
      kind,
      m.setup
        .lines(kind)
        .map((g, x) => (x === i ? g.filter((_, y) => y !== j) : g))
        .filter((g) => g.length),
    );
  const clear = () => {
    m.setup.setLines('who', []);
    m.setup.setLines('rows', []);
    m.setup.change((d) => showAll(setRows(setWho(d, []), [])));
  };
  return (
    <div className="tv__box tv__empty" ref={back}>
      <h2>{filtered ? none : 'Όλες οι γραμμές είναι κρυμμένες'}</h2>
      <div className="tv__chips">
        {chips.map((c) => (
          <button
            key={c.kind + c.i + '.' + c.j}
            type="button"
            className="tv__chip"
            aria-label={'Βγάλε τον όρο ' + c.text}
            onClick={() => drop(c.kind, c.i, c.j)}
          >
            {c.text} ×
          </button>
        ))}
      </div>
      <Button variant="outline" onClick={filtered ? clear : () => m.setup.change(showAll)}>
        {filtered ? 'Βγάλε όλα τα φίλτρα' : 'Δείξε τες'}
      </Button>
    </div>
  );
}
