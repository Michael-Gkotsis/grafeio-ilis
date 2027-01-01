// The band row of «Κινήσεις»: a reason with «Είσοδος όλων», or a day.
// Purpose: `MBand`: the words of a group of moves and, for hand moves that are out, the button that opens the entry
//   dialog for all of them.
// Does NOT: decide the groups (model/movesLook.ts) or write an entry (the dialog does).
// Owner layer: renderer/pages/weapons. Why: new look, step 2: the bands do the job of the old reason chips.
// Covering test: test/weapons-moves-screen.test.ts.
import type { CSSProperties } from 'react';
import { Button } from '../../../shared/ui';
import type { MoveBand } from '../model/movesLook';

/** Props of `MBand`. */
export interface MBandProps {
  band: MoveBand;
  style: CSSProperties;
  /** The first band with a button: it is filled, and Ctrl+K «Είσοδος όλων…» goes to it. */
  first: boolean;
  onIn: (ids: string[]) => void;
}

/** One band. */
export function MBand({ band, style, first, onIn }: MBandProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role, the rows are positioned by the virtual list
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    <div className="wmoves__band" style={style} role="row">
      <b>{band.title}</b>
      <span className="wmoves__sub">{band.sub}</span>
      {band.ids.length > 0 && (
        <Button
          size="sm"
          variant={first ? 'default' : 'outline'}
          className="wst__btn wmoves__all"
          data-moves-in={first ? '' : undefined}
          onClick={() => onIn(band.ids)}
          data-tip="Μπαίνουν στον οπλοβαστό όλα της ομάδας που φαίνονται, με μία ώρα· ο διάλογος ρωτά πριν γραφτεί"
        >
          Είσοδος όλων ({band.ids.length})…
        </Button>
      )}
    </div>
  );
}
