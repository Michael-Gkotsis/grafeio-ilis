// The small icon button in the corner of the table: rows become columns and back.
//
// Purpose: `TurnButton`, in the first cell of both tables.
// Does NOT: turn anything: the table has one press handler that reads `data-turn`.
// Owner layer: renderer/pages/tableview.
// Why: it is a quiet action on the table itself (@decision Michael 23/12), not a button of the bar. It is its own tab
//   stop, outside the arrows of the table.
// Covering test: test/tableview-turn.test.ts.

/** The name of the action: its tip and what a screen reader says. */
export const TURN_WORDS = 'Γραμμές ⇄ Στήλες';

/** Props of `TurnButton`. */
export interface TurnButtonProps {
  /** The table is turned. */
  on: boolean;
}

/** The button. */
export const TurnButton = ({ on }: TurnButtonProps) => (
  <button
    type="button"
    className="tv__turn"
    aria-pressed={on}
    aria-label={TURN_WORDS}
    data-tip={TURN_WORDS}
    data-turn="1"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 19V9a2 2 0 0 1 2-2h11" />
      <path d="M3 16l3 3 3-3" />
      <path d="M16 4l3 3-3 3" />
    </svg>
  </button>
);
