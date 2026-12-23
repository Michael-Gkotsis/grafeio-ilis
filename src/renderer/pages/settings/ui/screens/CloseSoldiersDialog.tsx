// The question when the user closes «Στρατιώτες».
//
// Purpose: `CloseSoldiersDialog` lists the functions that have only soldiers (ticked) and those that serve both (not
//   ticked); its button closes all the ticked ones in one change.
// Does NOT: save (the card runs the command) or decide the lists (shared/lib/functions.ts `closesWith`).
// Owner layer: renderer/pages/settings. Covering test: test/closed-settings.test.ts.
import { useState } from 'react';
import type { CloseAsk, Fn } from '../../../../shared/lib/functions';
import { Button, Dialog } from '../../../../shared/ui';
import { askButton, fnList, fnName } from '../../model/functionsView';

interface Props {
  ask: CloseAsk;
  onClose: () => void;
  /** The ticked functions («Στρατιώτες» is not in the list). */
  onYes: (ticked: Fn[]) => void;
}

/** The dialog. */
export function CloseSoldiersDialog({ ask, onClose, onYes }: Props) {
  const [ticked, setTicked] = useState<ReadonlySet<Fn>>(() => new Set(ask.ticked));
  const flip = (fn: Fn) =>
    setTicked((t) => {
      const next = new Set(t);
      if (!next.delete(fn)) next.add(fn);
      return next;
    });
  const chosen = [...ask.ticked, ...ask.unticked].filter((f) => ticked.has(f));
  const group = (title: string, fns: readonly Fn[]) =>
    fns.length > 0 && (
      <fieldset className="scr-ask__group">
        <legend>{title}</legend>
        {fns.map((fn) => (
          <label key={fn} className="ui-checkrow">
            <input type="checkbox" className="ui-check" checked={ticked.has(fn)} onChange={() => flip(fn)} />
            <span>{fnName(fn)}</span>
          </label>
        ))}
      </fieldset>
    );
  return (
    <Dialog
      title="Κλείσε τους Στρατιώτες;"
      onClose={onClose}
      dirty={false}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => onYes(chosen)}>{askButton(chosen)}</Button>
        </>
      }
    >
      <p className="scr-ask__text">
        {ask.from.length > 0 && 'Οι στρατιώτες φεύγουν από ' + fnList(ask.from) + '. '}
        Μένουν μόνο τα στελέχη.
      </p>
      {group('Κλείσε και αυτές, έχουν μόνο στρατιώτες', ask.ticked)}
      {group('Αν μείνουν ανοιχτές, δείχνουν και στρατιώτες', ask.unticked)}
    </Dialog>
  );
}
