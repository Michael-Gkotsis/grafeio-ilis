// «Καταστάσεις › Κινήσεις»: secondments, own move reasons, planned moves and exits from the strength, with dates.
// Purpose: `MovesTab` draws the filters «Τώρα / Μελλοντικές / Έληξαν», the rows, «Επιστροφή…» and «+ Νέα κίνηση».
// Does NOT: decide the rows (model/view.ts does) or write anything itself: the return is the same move window as the
//   soldier card (`MoveDialog`) or the existing command `endStatus`, and «+ Νέα κίνηση» opens that same window.
// Owner layer: renderer/widgets/moves-list. Why: the secondment left «Ιατρικά» (PR 2.32, M-15); it needs its own list.
// Covering test: test/pr232-moves-tab.test.ts.
import { useMemo, useState } from 'react';
import { dm } from '../../../../shared/dates';
import type { Person } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import { RkName, rkShort } from '../../../entities/person';
import { MoveDialog } from '../../../features/unit-moves';
import { useNav, useStore, Writable } from '../../../shared/model';
import { Button, PageHeader, Segmented } from '../../../shared/ui';
import { EndMoveDialog, NewMoveDialog } from './MoveDialogs';
import { PHASES, emptyText, inPhase, moveItems, phaseCounts, type MoveItem, type MovePhase } from '../model/view';

/** «12/01 – 12/03», «από 12/01» (no end) or «01/02» (an exit). */
const span = (x: MoveItem) =>
  x.phase !== 'next' && !x.to && x.word !== 'Εκτός δύναμης'
    ? 'από ' + dm(x.from)
    : x.to
      ? dm(x.from) + ' – ' + dm(x.to)
      : dm(x.from);

/** The open dialog of a row: the move window (a return) or the question that ends a secondment. */
type Back = { kind: 'move'; p: Person } | { kind: 'end'; item: MoveItem } | null;

/** One row: name, the move word with where, the dates and «Επιστροφή…». */
function moveRow(x: MoveItem, p: Person, open: (b: Back) => void, openPerson: (pid: number) => void) {
  return (
    <li key={x.key}>
      <div>
        <button type="button" className="linkish who" onClick={() => openPerson(x.pid)}>
          <RkName p={p} />
        </button>{' '}
        <b>{x.word}</b>
        {x.detail ? ' · ' + x.detail : ''} <small>{span(x)}</small>
      </div>
      {x.back && (
        <Writable>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => open(x.back === 'move' ? { kind: 'move', p } : { kind: 'end', item: x })}
          >
            Επιστροφή…
          </Button>
        </Writable>
      )}
    </li>
  );
}

/** The tab. The filter is the route param `movePhase` (missing = «Τώρα»). */
export function MovesTab() {
  const { state, today } = useStore();
  const nav = useNav();
  const [back, setBack] = useState<Back>(null);
  const [adding, setAdding] = useState(false);
  const items = useMemo(() => moveItems(state, today), [state.statuses, state.people, today]);
  const counts = phaseCounts(items);
  const param = nav.params.movePhase;
  const phase: MovePhase = PHASES.some((f) => f.value === param) ? param : 'now';
  const rows = inPhase(items, phase);
  const people = new Map(state.people.map((p) => [p.id, p]));
  return (
    <div>
      <PageHeader level={2} title="Κινήσεις" sub="Αποσπάσεις, κινήσεις δύναμης και όσοι βγήκαν εκτός δύναμης.">
        {isUnit(state.settings) && (
          <Writable>
            <Button onClick={() => setAdding(true)}>+ Νέα κίνηση</Button>
          </Writable>
        )}
      </PageHeader>
      <div style={{ marginBottom: '12px' }}>
        <Segmented
          value={phase}
          onChange={(v: string) => nav.set({ movePhase: v })}
          items={PHASES.map((f) => ({ value: f.value, label: f.label + ' (' + counts[f.value] + ')' }))}
        />
      </div>
      <div className="ui-card">
        {rows.length ? (
          <ul className="rec">{rows.map((x) => moveRow(x, people.get(x.pid)!, setBack, nav.openPerson))}</ul>
        ) : (
          <div className="empty">{emptyText(phase)}</div>
        )}
      </div>
      {back?.kind === 'move' && <MoveDialog p={back.p} onClose={() => setBack(null)} />}
      {back?.kind === 'end' && (
        <EndMoveDialog name={rkShort(people.get(back.item.pid)!)} item={back.item} onClose={() => setBack(null)} />
      )}
      {adding && <NewMoveDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
