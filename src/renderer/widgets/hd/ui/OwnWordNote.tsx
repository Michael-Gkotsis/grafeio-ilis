// The line over the paper of the Ημερήσια Διαταγή when the unit has its own Word.
// Purpose: `OwnWordNote` says that the picture shows the form of the app, not the unit's Word, and gives «Άνοιξε το Word
//   για εκτύπωση» (writes the .docx as the export does and opens it).
// Does NOT: draw the Word (the app cannot) or write the file (`go` of model/hdActions.tsx does).
// Owner layer: renderer/widgets/hd. Why: P-087, the paper on the screen was not the file that comes out.
// Covering test: test/pr226-hd-word.test.tsx.
import { Button } from '../../../shared/ui';

/** Props of `OwnWordNote`. */
export interface OwnWordNoteProps {
  /** The name of the unit's Word. */
  name: string;
  busy: boolean;
  /** Writes the .docx and opens it. */
  onOpen: () => void;
}

export function OwnWordNote({ name, busy, onOpen }: OwnWordNoteProps) {
  return (
    <div className="hd__own" role="note">
      <b>Δείχνει το έντυπο της εφαρμογής</b>
      <span> Το χαρτί σου είναι το Word «{name}» και η εφαρμογή δεν μπορεί να το δείξει εδώ.</span>{' '}
      <Button size="sm" variant="outline" disabled={busy} onClick={onOpen}>
        Άνοιξε το Word για εκτύπωση
      </Button>
    </div>
  );
}
