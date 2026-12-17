// One box of the picker «Ποιος μπαίνει στη θέση;»: a fixed title line and a list that scrolls inside the box.
// Purpose: `PickBox` = title, count, the «Δείξε» button at the right end of the title line, and the scrolling body.
// Does NOT: know what the rows are (the dialog passes them as children) or open anything by itself.
// Owner layer: renderer/pages/guard. Why: Michael 8/12 (M-06): «Μπορούν» and «Δεν μπορούν» are two boxes of the same size,
//   the window does not grow when «Δείξε» is pressed, and «Δείξε» sits at the same place in each box.
// Covering test: test/pr219-seat-pick.test.ts.
import type { ReactNode } from 'react';
import { roomLong } from '../../../../shared/domain';
import type { PoolLinePart } from '../../../../core/org';
import { useStore } from '../../../shared/model';
import { Button, Select } from '../../../shared/ui';
import { PoolLine } from './PoolParts';

/** Props of {@link PickBox}. */
export interface PickBoxProps {
  /** The grid area: 'can', 'exit' or 'no'. */
  area: 'can' | 'exit' | 'no';
  title: string;
  /** The text after the title: «· 42». */
  count: string;
  /** What «Δείξε» does: its label and the click. Missing = no button. */
  toggle?: { label: string; onClick: () => void };
  /** A short line under the title (what a choice does in this box). */
  note?: string;
  children?: ReactNode;
}

/** The box. The title line never moves; only the list scrolls. */
export function PickBox({ area, title, count, toggle, note, children }: PickBoxProps) {
  return (
    <section className={'seat-pick__group seat-pick__group--' + area}>
      <h3 className="seat-pick__hd">
        {title} <span>{count}</span>
        {toggle && (
          <Button variant="outline" size="sm" onClick={toggle.onClick}>
            {toggle.label}
          </Button>
        )}
      </h3>
      {note && <p className="seat-pick__note">{note}</p>}
      <div className="seat-pick__body">{children}</div>
    </section>
  );
}

/** Props of {@link SeatPickBar}. */
export interface SeatPickBarProps {
  q: string;
  onQ: (v: string) => void;
  /** The rooms to choose from; none = no room filter. */
  rooms: number[];
  room: number | null;
  onRoom: (r: number | null) => void;
  /** L4.3: the data day of each office below (`poolsLine`); none = no line. */
  sources?: readonly PoolLinePart[];
}

/** The search box and the room filter above the boxes. */
export function SeatPickBar({ q, onQ, rooms, room, onRoom, sources = [] }: SeatPickBarProps) {
  const { state } = useStore();
  return (
    <>
      <PoolLine parts={sources} />
      <div className="seat-pick__bar">
        <input
          className="ui-input seat-pick__search"
          data-autofocus=""
          placeholder="Γράψε επώνυμο για να βρεις κάποιον…"
          value={q}
          onChange={(e) => onQ(e.target.value)}
        />
        {rooms.length > 0 && (
          <Select
            className="seat-pick__room-pick"
            aria-label="Θάλαμος"
            value={room ?? ''}
            onChange={(e) => onRoom(e.target.value === '' ? null : Number(e.target.value))}
          >
            <option value="">Θάλαμος: όλοι</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {roomLong(state.settings, r)}
              </option>
            ))}
          </Select>
        )}
      </div>
    </>
  );
}

/** Props of {@link SeatPickFoot}. */
export interface SeatPickFootProps {
  onRules: () => void;
  onSwapDay?: () => void;
  onEmpty?: () => void;
  onClose: () => void;
}

/** The footer: «Γιατί αυτή η σειρά;», the swap with another day and the empty seat (only when the seat has a man), «Άκυρο». */
export function SeatPickFoot({ onRules, onSwapDay, onEmpty, onClose }: SeatPickFootProps) {
  return (
    <>
      <button type="button" className="linkish seat-pick__link" onClick={onRules}>
        Γιατί αυτή η σειρά;
      </button>
      {onSwapDay && (
        <Button variant="outline" onClick={onSwapDay}>
          Ανταλλαγή με άλλη μέρα…
        </Button>
      )}
      {onEmpty && (
        <Button variant="destructive" onClick={onEmpty}>
          Άδειασε τη θέση
        </Button>
      )}
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
    </>
  );
}
