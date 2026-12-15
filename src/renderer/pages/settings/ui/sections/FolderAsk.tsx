// The question after «Φάκελος…» of one paper: «Να πάνε εκεί και τα άλλα χαρτιά της μέρας;».
// Purpose: `FolderAsk` lists the other daily papers with the folder each writes to now and takes the answer.
// Does NOT: save (model/useForms.ts `pickDir`) or decide who differs (model/sameFolder.ts).
// Owner layer: renderer/pages/settings. Why: P-172, Michael 15/12: nothing changes without his yes.
// Covering test: test/pr227b-same-folder.test.ts.
import { Button, Dialog } from '../../../../shared/ui';
import { paperWhere, type PaperNow } from '../../model/sameFolder';

/** Props of `FolderAsk`. */
export interface FolderAskProps {
  papers: PaperNow[];
  /** `true` = all papers go to the folder, `false` = only the paper that was picked (also Esc and ✕). */
  onAnswer: (all: boolean) => void;
}

/** The small question; closing it counts as «Όχι, μόνο αυτό». */
export function FolderAsk({ papers, onAnswer }: FolderAskProps) {
  return (
    <Dialog
      title="Να πάνε εκεί και τα άλλα χαρτιά της μέρας;"
      description="Αυτά τα χαρτιά γράφουν τώρα αλλού:"
      dirty={false}
      onClose={() => onAnswer(false)}
      footer={
        <>
          <Button variant="outline" onClick={() => onAnswer(false)}>
            Όχι, μόνο αυτό
          </Button>
          <Button onClick={() => onAnswer(true)}>Ναι, όλα σε αυτόν τον φάκελο</Button>
        </>
      }
    >
      <ul className="note">
        {papers.map((p) => (
          <li key={p.form}>
            <b>{p.label}</b>
            {': '}
            {paperWhere(p)}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
