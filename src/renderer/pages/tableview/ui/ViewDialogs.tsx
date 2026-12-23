// The small windows of the views: a name (save as, rename) and the question before a delete.
//
// Purpose: `NameDialog`, `DeleteViewDialog`.
// Does NOT: send a command (model/useViewActions.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { useState } from 'react';
import type { ShareChoice } from '../../../../core/tableview/viewShare';
import { viewNameProblem, VIEW_NAME_MAX, type SavedView, type ViewShare } from '../../../../core/tableview/savedView';
import { Button, Dialog, Segmented } from '../../../shared/ui';

/** Props of `NameDialog`. */
export interface NameDialogProps {
  title: string;
  confirm: string;
  name: string;
  share: ViewShare;
  choices: ShareChoice[];
  /** The own views and desk, for the name rule; `selfId` = the view that is renamed. */
  mine: readonly SavedView[];
  desk: string;
  selfId?: string;
  /** Why the view can only be its owner's («Μια σύγκριση στρατιωτών …»). */
  closed?: string;
  onDone: (name: string, share: ViewShare) => Promise<boolean>;
  onClose: () => void;
}

/** «Όνομα» and, when there is someone to share with, «Ποιος τη βλέπει». */
export function NameDialog(p: NameDialogProps) {
  const [name, setName] = useState(p.name);
  const choices = p.closed ? p.choices.filter((c) => c.id === 'mine') : p.choices;
  const [share, setShare] = useState<ViewShare>(choices.some((c) => c.id === p.share) ? p.share : 'mine');
  const [tried, setTried] = useState(false);
  const problem = viewNameProblem(name, p.mine, p.desk, p.selfId);
  const done = async () => {
    setTried(true);
    const kept = p.closed ? 'mine' : p.share;
    if (!problem && (await p.onDone(name.trim(), choices.length ? share : kept))) p.onClose();
  };
  return (
    <Dialog
      title={p.title}
      onClose={p.onClose}
      footer={
        <>
          <Button variant="outline" onClick={p.onClose}>
            Άκυρο
          </Button>
          <Button onClick={done}>{p.confirm}</Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="tv-name">
          Όνομα
        </label>
        <input
          id="tv-name"
          className="ui-input"
          data-autofocus
          maxLength={VIEW_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && done()}
        />
        {tried && problem && (
          <p className="tv__err" role="alert">
            {problem}
          </p>
        )}
      </div>
      {choices.length > 0 && (
        <div className="field">
          <span className="field__label">Ποιος τη βλέπει</span>
          <Segmented
            label="Ποιος τη βλέπει"
            value={share}
            onChange={(v) => setShare(v as ViewShare)}
            items={choices.map((c) => ({ value: c.id, label: c.label }))}
          />
          {p.closed && p.choices.length > 1 && <p className="tv__note">{p.closed}</p>}
        </div>
      )}
    </Dialog>
  );
}

/** The question before a delete. */
export function DeleteViewDialog({
  name,
  onDelete,
  onClose,
}: {
  name: string;
  onDelete: () => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <Dialog
      role="alertdialog"
      title={'Να διαγραφεί η προβολή «' + name + '»;'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={async () => (await onDelete()) && onClose()}>
            Διαγραφή
          </Button>
        </>
      }
    />
  );
}
