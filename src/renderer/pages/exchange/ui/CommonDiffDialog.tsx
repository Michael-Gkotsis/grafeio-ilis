// The window «Δες…» of an office whose common settings differ: the lines, «Άφησέ το έτσι» and «Στείλε…».
// Purpose: `CommonDiffDialog` draws ours against theirs for each part.
// Does NOT: change anything by itself: «Στείλε…» opens the dialog of the common settings for this office only.
// Owner layer: renderer/pages/exchange. Covering test: test/levels-common-diff.test.ts.
import { Fragment } from 'react';
import type { OfficeDiff } from '../../../../shared/ipc/org';
import { Writable } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';

/** The dialog; `onLeave` gets the mark of each part shown. */
export function CommonDiffDialog({
  name,
  diff,
  onLeave,
  onSend,
  onClose,
}: {
  name: string;
  diff: OfficeDiff;
  onLeave: (marks: Record<string, string>) => void;
  onSend: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={'Κοινές ρυθμίσεις: ' + name}
      onClose={onClose}
      footer={
        <>
          <Writable>
            <Button
              variant="outline"
              onClick={() => onLeave(Object.fromEntries(diff.parts.map((p) => [p.part, p.mark])))}
            >
              Άφησέ το έτσι
            </Button>
          </Writable>
          <Button variant="outline" onClick={onClose}>
            Κλείσε
          </Button>
          <Writable>
            <Button onClick={onSend}>Στείλε…</Button>
          </Writable>
        </>
      }
    >
      <table className="ex-diff">
        <thead>
          <tr>
            <th scope="col">Τι</th>
            <th scope="col">Δικά μας</th>
            <th scope="col">Δικά τους</th>
          </tr>
        </thead>
        <tbody>
          {diff.parts.map((p) => (
            <Fragment key={p.part}>
              <tr>
                <th scope="rowgroup" colSpan={3} className="ex-diff__part">
                  {p.name}
                </th>
              </tr>
              {p.lines.map((l) => (
                <tr key={l.what + l.ours}>
                  <td>{l.what}</td>
                  <td>{l.ours}</td>
                  <td>{l.theirs}</td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
