// «Καταστάσεις › Κινήσεις»: secondments, own move reasons, planned moves and exits from the strength, with dates.
// Purpose: `MovesTab` draws the filters «Τώρα / Μελλοντικές / Έληξαν», the rows, «Επιστροφή…» and «+ Νέα κίνηση».
// Does NOT: decide the rows (model/view.ts does) or write anything itself: the return is the same move window as the
//   soldier card (`MoveDialog`) or the existing command `endStatus`, and «+ Νέα κίνηση» opens that same window.
// Owner layer: renderer/widgets/moves-list. Why: the secondment left «Ιατρικά» (PR 2.32, M-15); it needs its own list.
// Covering test: test/pr232-moves-tab.test.ts.
import { useMemo, useState } from 'react';
import { dm } from '../../../../shared/dates';
import type { Person, Status } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import { OfficeTag, RkName, rkShort } from '../../../entities/person';
import { StatusFixDialog } from '../../../features/fix-status';
import { LISTS_TAB, ListEditor, kindListsOf, openTabs } from '../../../features/list-edit';
import { MoveDialog } from '../../../features/unit-moves';
import { useNav, useStore, Writable } from '../../../shared/model';
import { sidesOf } from '../../../shared/lib/functions';
import type { ListExtras } from '../../../shared/lib/listExtras';
import { Button, PageHeader, Segmented } from '../../../shared/ui';
import { EndMoveDialog, NewMoveDialog } from './MoveDialogs';
import { OfficeMoves } from './OfficeMoves';
import { PHASES, emptyText, inPhase, moveItems, phaseCounts, type MoveItem, type MovePhase } from '../model/view';

/** «12/01 – 12/03», «από 12/01» (no end) or «01/02» (an exit). */
const span = (x: MoveItem) =>
  x.phase !== 'next' && !x.to && x.word !== 'Εκτός δύναμης'
    ? 'από ' + dm(x.from)
    : x.to
      ? dm(x.from) + ' – ' + dm(x.to)
      : dm(x.from);

/** The open dialog of a row: the move window (a return), the question that ends a secondment, or «Άλλαξε». */
type Back = { kind: 'move'; p: Person } | { kind: 'end'; item: MoveItem } | { kind: 'fix'; st: Status } | null;

/** One row: name, the move word with where, the dates, «Επιστροφή…» and «Άλλαξε». */
function moveRow(x: MoveItem, p: Person, open: (b: Back) => void, openPerson: (pid: number) => void, st?: Status) {
  return (
    <li key={x.key}>
      <div>
        <button type="button" className="linkish who" onClick={() => openPerson(x.pid)}>
          <RkName p={p} />
        </button>
        <OfficeTag sub={p.sub} />{' '}
        <b>{x.word}</b>
        {x.detail ? ' · ' + x.detail : ''} <small>{span(x)}</small>
      </div>
      {(x.back || (x.fix && st)) && (
        <Writable>
          {x.back && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => open(x.back === 'move' ? { kind: 'move', p } : { kind: 'end', item: x })}
            >
              Επιστροφή…
            </Button>
          )}
          {x.fix && st && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => open({ kind: 'fix', st })}
              data-tip="Μπήκε λάθος; Άλλαξε ημερομηνίες και στοιχεία ή σβήσε το"
              data-tip-side="left"
            >
              Άλλαξε
            </Button>
          )}
        </Writable>
      )}
    </li>
  );
}

/** Props of `MovesTab`. */
export interface MovesTabProps {
  /** PA.2: what the status page adds around the list (tiles, cadre rows, a kind filter); none = as before. */
  extras?: ListExtras;
}

/** The tab. The filter is the route param `movePhase` (missing = «Τώρα»). */
export function MovesTab({ extras }: MovesTabProps = {}) {
  const { state, today } = useStore();
  const nav = useNav();
  const [back, setBack] = useState<Back>(null);
  const [adding, setAdding] = useState(false);
  const items = useMemo(() => moveItems(state, today), [state.statuses, state.people, today]);
  const counts = phaseCounts(items);
  const param = nav.params.movePhase;
  const phase: MovePhase = PHASES.some((f) => f.value === param) ? param : 'now';
  // PA.1: the last inner tab «Λίστες» (the move reasons) is one more value of the same param
  const sides = sidesOf(state.settings);
  // only the cadre open: the soldiers' rows, phases and «Λίστες» are gone, «+ Νέα κίνηση» asks which member
  const cadreOnly = sides === 'c';
  const lists = kindListsOf('kin', sides);
  const listsTab = param === LISTS_TAB && lists.length > 0;
  const kindRows = inPhase(items, phase);
  const rows = extras?.kind && phase === 'now' ? kindRows.filter((x) => x.word === extras.kind) : kindRows;
  const people = new Map(state.people.map((p) => [p.id, p]));
  const statuses = new Map(state.statuses.map((st) => [st.id, st]));
  // a company has no move window (`addMove` is unit mode only): a secondment is declared as before
  const add = () =>
    isUnit(state.settings) && !cadreOnly ? setAdding(true) : nav.declare({ type: 'APS', from: today });
  const tabs = openTabs('kin', sides, [
    ...PHASES.map((f) => ({ value: f.value as string, label: f.label + ' (' + counts[f.value] + ')' })),
    { value: LISTS_TAB, label: 'Λίστες', tip: 'Οι λόγοι κίνησης που έχεις φτιάξει' },
  ]);
  return (
    <div>
      <PageHeader
        level={2}
        title="Κινήσεις"
        sub={
          cadreOnly ? 'Αποσπάσεις και άλλες κινήσεις.' : 'Αποσπάσεις, κινήσεις δύναμης και όσοι βγήκαν εκτός δύναμης.'
        }
      >
        <Writable>
          <Button onClick={add}>+ Νέα κίνηση</Button>
        </Writable>
      </PageHeader>
      {tabs.length > 1 && (
        <div className="moves__phases">
          <Segmented
            value={listsTab ? LISTS_TAB : cadreOnly ? 'now' : phase}
            onChange={(v: string) => nav.set({ movePhase: v })}
            items={tabs}
          />
        </div>
      )}
      {listsTab && <ListEditor ids={lists} />}
      {!listsTab && extras?.top}
      {!listsTab && !extras?.hideList && (
        <div className="ui-card">
          {rows.length ? (
            <ul className="rec">
              {rows.map((x) =>
                moveRow(x, people.get(x.pid)!, setBack, nav.openPerson, x.sid ? statuses.get(x.sid) : undefined),
              )}
            </ul>
          ) : (
            <div className="empty">{emptyText(phase)}</div>
          )}
        </div>
      )}
      {!listsTab && !cadreOnly && <OfficeMoves />}
      {!listsTab && extras?.below}
      {back?.kind === 'move' && <MoveDialog p={back.p} onClose={() => setBack(null)} />}
      {back?.kind === 'end' && (
        <EndMoveDialog name={rkShort(people.get(back.item.pid)!)} item={back.item} onClose={() => setBack(null)} />
      )}
      {back?.kind === 'fix' && <StatusFixDialog st={back.st} onClose={() => setBack(null)} />}
      {adding && <NewMoveDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
