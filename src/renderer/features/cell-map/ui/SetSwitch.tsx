// The row of the sets of the general Excel on top of the screen «Χάρτης…» (PC.5b, mockup C11).
//
// Purpose: `SetSwitch` shows «Σετ υπηρεσιών:» with a button for every set that comes out from the general file (✓ = its map
//   is saved as done, «· N» = seats with no answer) and, when the draft of the open set is not saved, the question before
//   another set opens.
// Does NOT: load a set or save (model/useSetSwitch.ts) or count the seats (model/setSwitch.ts).
// Owner layer: renderer/features/cell-map.
// Why: the texts, lists and rows of the form are the same for every set; the user maps the seats set by set on one layout.
// Covering test: test/pc5b-screen.test.ts.
import type { SetMark } from '../../../../core/excel-in/cellMapShare';
import { Button, NextStep } from '../../../shared/ui';
import { leaveText, markText } from '../model/setSwitch';

/** Props of `SetSwitch`. */
export interface SetSwitchProps {
  marks: SetMark[];
  /** The id of the open set. */
  active: string;
  /** The set the user waits to open while the question shows; null = no question. */
  want: string | null;
  onGo(id: string): void;
  onSave(): void;
  onDiscard(): void;
  onStay(): void;
}

/** The switch of the sets, and the question about unsaved changes under it. */
export function SetSwitch({ marks, active, want, onGo, onSave, onDiscard, onStay }: SetSwitchProps) {
  const open = marks.find((mark) => mark.id === active);
  return (
    <div className="cmap__sets">
      <div className="cmap__setrow">
        <span className="cmap__setlabel">Σετ υπηρεσιών:</span>
        {marks.map((mark) => (
          <Button
            key={mark.id}
            size="sm"
            variant={mark.id === active ? 'default' : 'outline'}
            aria-pressed={mark.id === active}
            onClick={() => onGo(mark.id)}
          >
            {markText(mark)}
          </Button>
        ))}
      </div>
      {want && (
        <NextStep
          tone="warn"
          title={
            leaveText(open?.name || '') +
            ' Να τις αποθηκεύσω πριν ανοίξει το ' +
            (marks.find((x) => x.id === want)?.name || '') +
            ';'
          }
          actions={
            <>
              <Button onClick={onSave}>Αποθήκευση</Button>
              <Button variant="outline" onClick={onDiscard}>
                Χωρίς αποθήκευση
              </Button>
              <Button variant="ghost" onClick={onStay}>
                Μένω εδώ
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
