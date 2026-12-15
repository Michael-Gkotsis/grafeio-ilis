// «✕» of a source file row: the question before the link to the Excel is removed (PR 2.28, P-229).
// Purpose: `UnlinkDialog` says what stops, what stays (the file itself) and asks «Αφαίρεση» or «Άκυρο».
// Does NOT: remove the link (the `onGo` of `useSources` does) or touch the file.
// Owner layer: renderer/pages/settings. Why: one press used to stop the link with no question; a sergeant who did not see
//   the message went on with an app that no longer wrote to his Excel.
// Covering test: test/pr228-source-texts.test.ts.
import { KIND, type ListKind } from '../../../../../shared/sources';
import { Button, Dialog } from '../../../../shared/ui';
import { unlinkText } from '../../model/sourcesView';

/** Props of `UnlinkDialog`. */
export interface UnlinkDialogProps {
  list: ListKind;
  /** The file of the link (its name is shown). */
  file: string;
  onClose: () => void;
  onGo: () => void;
}

/** The confirm dialog; the file is never changed. */
export function UnlinkDialog({ list, file, onClose, onGo }: UnlinkDialogProps) {
  return (
    <Dialog
      title={'Αφαίρεση του αρχείου: ' + KIND[list].label}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={onGo}>
            Αφαίρεση
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{unlinkText(list, file)}</p>
    </Dialog>
  );
}
