// One row of the list of parts of a page of the ΗΚΑΙ («Πίσω σελίδα», «Μπροστά σελίδα»): title, source, switch, «Άλλαξε».
// Purpose: `PartRow` is the row; `PartList` is the `<ul>` that holds the rows. The same two draw the back and the front list.
// Does NOT: know what a part is or save: the page passes the switch and the actions.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): each part of the paper is one row with a switch and a source.
// Covering test: test/pc6c-parts-screen.test.ts.
import type { ReactNode } from 'react';
import { Button, Switch } from '../../../../shared/ui';

/** Props of {@link PartRow}. */
export interface PartRowProps {
  /** The title as it is on the paper (the user's own parts too). */
  title: string;
  /** Where its lines come from, in one sentence. */
  source: string;
  /** The switch of the row: `checked` and what a press does; missing = the part has no switch (always on). */
  sw?: { checked: boolean; onChange: (on: boolean) => void };
  /** The panel of this row is open. */
  open: boolean;
  onOpen: () => void;
  /** Buttons at the right end (▲ ▼ and «Διαγραφή» of an own part). */
  extra?: ReactNode;
}

/** The list that holds the rows. */
export function PartList({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul className="hkback__list" aria-label={label}>
      {children}
    </ul>
  );
}

/** A row. A part that is switched off shows its title grey. */
export function PartRow({ title, source, sw, open, onOpen, extra }: PartRowProps) {
  const off = sw ? !sw.checked : false;
  return (
    <li className={'hkback__row' + (open ? ' hkback__row--open' : '') + (off ? ' hkback__row--off' : '')}>
      <div className="hkback__text">
        <span className="hkback__title">{title}</span>
        <span className="hkback__src">{source}</span>
      </div>
      <div className="hkback__act">
        {sw ? (
          <Switch checked={sw.checked} onChange={sw.onChange} label={title}>
            {sw.checked ? 'Ανοιχτή' : 'Κλειστή'}
          </Switch>
        ) : (
          <span className="hkback__always">Πάντα</span>
        )}
        {extra}
        <Button size="sm" variant="outline" aria-pressed={open} onClick={onOpen}>
          Άλλαξε
        </Button>
      </div>
    </li>
  );
}
