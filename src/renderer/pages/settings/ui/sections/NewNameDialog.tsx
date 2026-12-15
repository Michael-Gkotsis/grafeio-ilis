// «Νέο αρχείο…» of «Αρχεία Excel»: the optional file name of a new separate file.
// Purpose: `NewNameDialog`, with the default name in the box and a preview of the final name.
// Does NOT: make the file (model/useSources.ts does, through `srcNewFile`) or overwrite one (the main process adds (2)).
// Owner layer: renderer/pages/settings. Why: Michael 13/11, the files get the names the office uses.
// Covering test: test/file-names.test.ts.
import { type ChangeEvent, type KeyboardEvent, useState } from 'react';
import type { Settings } from '../../../../../shared/domain';
import { newStem, safeName } from '../../../../../shared/fileNames';
import { KIND, type ListKind } from '../../../../../shared/sources';
import { useStore } from '../../../../shared/model';
import { Button, Dialog } from '../../../../shared/ui';

/** Props of `NewNameDialog`. */
export interface NewNameDialogProps {
  kind: ListKind;
  st: Settings;
  onClose: () => void;
  /** Gets the typed name, trimmed ('' = the default). */
  onGo: (name: string) => void;
  /** The file the new SHEET goes into («Νέος μήνας» of the duty check): the window says «Νέο φύλλο» and has no name (P-163 a). */
  sheetIn?: string | null;
}

/** Asks the name of a new file; empty = the default. */
export function NewNameDialog({ kind, st, onClose, onGo, sheetIn }: NewNameDialogProps) {
  const { today } = useStore();
  const [name, setName] = useState('');
  const stem = newStem(st, kind, today);
  const go = () => onGo(name.trim());
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button onClick={go}>{sheetIn ? 'Φτιάξε το φύλλο' : 'Φτιάξε το αρχείο'}</Button>
    </>
  );
  const nameBox = (
    <>
      <div className="field">
        <label className="field__label" htmlFor="nf-name">
          Όνομα αρχείου (προαιρετικό)
        </label>
        <input
          id="nf-name"
          className="ui-input"
          data-autofocus=""
          maxLength={120}
          placeholder={stem}
          value={name}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') go();
          }}
        />
        <span className="field__help">
          Κενό = «{stem}». Μπαίνει στον φάκελο των αρχείων αυτού του είδους. Αν υπάρχει ήδη αρχείο με αυτό το όνομα, δεν
          γράφεται πάνω του: παίρνει (2).
        </span>
      </div>
      <p className="note">
        Θα λέγεται: <b className="num">{safeName(name) || stem}.xlsx</b>
      </p>
    </>
  );
  return (
    <Dialog
      title={
        sheetIn
          ? 'Νέο φύλλο: ' + KIND[kind].label
          : kind === 'people'
            ? 'Νέο Δυναμολόγιο'
            : 'Νέο αρχείο: ' + KIND[kind].label
      }
      description={
        sheetIn
          ? 'Η εφαρμογή προσθέτει φύλλο για τον τρέχοντα μήνα στο ' +
            sheetIn +
            ', με όλους τους ενεργούς. Οι προηγούμενοι μήνες μένουν όπως είναι.'
          : 'Η εφαρμογή φτιάχνει καινούργιο Excel με ό,τι έχει και το κρατά ενημερωμένο.'
      }
      onClose={onClose}
      footer={footer}
    >
      {!sheetIn && nameBox}
    </Dialog>
  );
}
