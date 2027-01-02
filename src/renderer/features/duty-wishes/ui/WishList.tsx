// The lines of a window of the wishes: the live ones, and the ended ones folded at the bottom.
// Purpose: `WishList`. «Βγάλ’ το» only where the office may write.
// Does NOT: remove anything (the window runs the command).
// Owner layer: renderer/features/duty-wishes. Why: a long list scrolls inside the window.
// Covering test: test/wishes-windows.test.ts.
import { Button } from '../../../shared/ui';
import type { WishLists, WishRow } from '../model/view';

export interface WishListProps {
  lists: WishLists;
  /** Missing = read only. */
  onDrop?: (id: string) => void;
}

function lines(rows: WishRow[], onDrop?: (id: string) => void) {
  return (
    <ul className="dwish__list">
      {rows.map((r) => (
        <li key={r.id} className="dwish__row">
          <b>{r.who}</b>
          <span>{r.what}</span>
          <span>{r.more}</span>
          <span>{r.text}</span>
          {onDrop && (
            <Button variant="outline" aria-label={'Βγάλ’ το: ' + r.who} onClick={() => onDrop(r.id)}>
              Βγάλ’ το
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function WishList({ lists, onDrop }: WishListProps) {
  return (
    <div className="dwish__lists">
      {lines(lists.live, onDrop)}
      {lists.ended.length > 0 && (
        <details>
          <summary>Έληξαν ({lists.ended.length})</summary>
          {lines(lists.ended, onDrop)}
        </details>
      )}
    </div>
  );
}
