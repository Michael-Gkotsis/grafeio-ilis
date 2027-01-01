// The panel at the side of the board: what can be added, or one widget (size, place, contents).
//
// Purpose: `AddPanel` and `WidgetPanel`.
// Does NOT: hold the rules or run a command (model/useTodayBoard.ts).
// Owner layer: renderer/pages/settings.
// Covering test: test/today-board-screen.test.ts.
import type { Ref } from 'react';
import type { WidgetSize } from '../../../../../../core/model/todayPage';
import { isShown } from '../../../../../shared/lib/shown';
import { useStore } from '../../../../../shared/model';
import { Button, Segmented } from '../../../../../shared/ui';
import { useMedia } from '../../../../../shared/ui/useMedia';
import type { BoardItem } from '../../../model/todayBoard';
import type { TodayBoardModel } from '../../../model/useTodayBoard';
import { ChoiceList } from './ChoiceList';
import { useKeepFocus } from './useKeepFocus';

const SIZES: Record<WidgetSize, string> = { s: 'Μικρό', m: 'Μεσαίο', l: 'Μεγάλο' };

interface AddProps {
  m: TodayBoardModel;
  head: Ref<HTMLHeadingElement>;
  onAdded: (id: string) => void;
  /** Opens the window «Προβολές στο Σήμερα». */
  onViews: () => void;
}

export function AddPanel({ m, head, onAdded, onViews }: AddProps) {
  const { state } = useStore();
  const views = isShown(state.settings, 'analyses');
  const rows = [
    ...m.addable.map((w) => ({
      key: w.id,
      name: w.name,
      put: () => {
        m.add(w.id);
        onAdded(w.id);
      },
    })),
    ...(views ? [{ key: 'view', name: 'Προβολή από τις Αναλύσεις…', put: onViews }] : []),
  ];
  return (
    <>
      <h3 className="twset__h3" tabIndex={-1} ref={head}>
        Πρόσθεσε
      </h3>
      {rows.length ? (
        <ul className="twset__list">
          {rows.map((r) => (
            <li key={r.key}>
              <span>{r.name}</span>
              <Button variant="outline" size="sm" aria-label={'Βάλ’ το: ' + r.name} onClick={r.put}>
                Βάλ’ το
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="twset__say">Όλα είναι ήδη στο Σήμερα.</p>
      )}
    </>
  );
}

function Place({ m, item }: { m: TodayBoardModel; item: BoardItem }) {
  const keep = useKeepFocus(m.board.map((b) => b.id).join());
  const at = m.board.findIndex((b) => b.id === item.id);
  const arrow = (by: -1 | 1, words: string, off: boolean) => (
    <Button
      variant="outline"
      size="sm"
      data-move=""
      disabled={off}
      why={by < 0 ? 'Είναι ήδη στην αρχή' : 'Είναι ήδη στο τέλος'}
      onClick={(e) => {
        keep(e.currentTarget);
        m.move(item, by);
      }}
    >
      {words}
    </Button>
  );
  return (
    <div className="twset__s">
      <span>Θέση</span>
      <span className="twset__arrows">
        {arrow(-1, '▲ Πιο πριν', at === 0)}
        {arrow(1, '▼ Πιο μετά', at === m.board.length - 1)}
      </span>
    </div>
  );
}

function Contents({ m, item }: { m: TodayBoardModel; item: BoardItem }) {
  if (item.id === 'do' || item.id === 'now')
    return (
      <ChoiceList
        title={item.id === 'do' ? 'Ποια κουμπιά δείχνει' : 'Ποια νούμερα δείχνει'}
        rows={m.tileRows(item.id)}
        onTick={(key, on) => m.tick(item, key, on)}
        order={{
          move: (key, by) => m.moveTile(item, key, by),
          drop: (key, target) => m.dropTile(item, key, target),
        }}
      />
    );
  if (item.id !== 'jobs') return null;
  return (
    <>
      <ChoiceList title="Ποιες δουλειές δείχνει" rows={m.jobRows()} onTick={m.job} />
      <p className="twset__say">Ό,τι βιάζεται φαίνεται πάνω στη σελίδα και όταν δεν είναι τσεκαρισμένο.</p>
    </>
  );
}

interface WidgetProps {
  m: TodayBoardModel;
  item: BoardItem;
  head: Ref<HTMLHeadingElement>;
  onRemoved: () => void;
}

export function WidgetPanel({ m, item, head, onRemoved }: WidgetProps) {
  // the rule of widgets.css: below 1080 px a list of half a row takes the whole row
  const narrow = useMedia('(max-width: 1080px)');
  const list = item.id !== 'do' && item.id !== 'now';
  return (
    <>
      <div className="twset__ph">
        <h3 className="twset__h3" tabIndex={-1} ref={head}>
          {item.name}
        </h3>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            m.remove(item);
            onRemoved();
          }}
        >
          Βγάλ’ το
        </Button>
      </div>
      {item.sizes.length > 1 && (
        <div className="twset__s">
          <span>Μέγεθος</span>
          <Segmented
            small={true}
            label="Μέγεθος"
            value={item.size}
            onChange={(size) => size !== item.size && m.size(item, size)}
            items={item.sizes.map((value) => ({ value, label: SIZES[value] }))}
          />
        </div>
      )}
      {narrow && list && item.size === 'm' && <p className="twset__say">Σε αυτό το παράθυρο πιάνει όλη τη γραμμή.</p>}
      <Place m={m} item={item} />
      <Contents m={m} item={item} />
    </>
  );
}
