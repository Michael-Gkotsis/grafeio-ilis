// The two small dialogs of the list of headers: a name (new header or rename), and the deletion.
// Purpose: `NameDialog` asks for a name and, for a new header, a start (`PRESETS`); `DeleteDialog` says where the header is used.
// Does NOT: save (the callbacks do).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts NameDialog and the `del` dialog).
// Covering test: test/screens-settings-guide.test.ts.
import { useState } from 'react';
import { PRESETS, TODAY_NAME, type DocHead, type PresetId } from '../../../../../shared/docHead';
import type { SigForm } from '../../../../../shared/sigs';
import { Button, Dialog } from '../../../../shared/ui';
import { formLabel } from '../../../../entities/doc-head';

/** Props of `NameDialog`. `presets`: also ask where to start (a new header). */
export interface NameDialogProps {
  title: string;
  name: string;
  presets: boolean;
  ok: string;
  onOk: (name: string, preset: PresetId) => void;
  onClose: () => void;
}

/** The name dialog. */
export function NameDialog({ title, name, presets, ok, onOk, onClose }: NameDialogProps) {
  const [n, setN] = useState(name);
  const [p, setP] = useState<PresetId>('today');
  const go = () => n.trim() && onOk(n, p);
  return (
    <Dialog
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!n.trim()} why={!n.trim() ? 'Γράψε όνομα' : undefined} onClick={go}>
            {ok}
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="hd-nm">
          Όνομα
        </label>
        <input
          id="hd-nm"
          className="ui-input"
          value={n}
          maxLength={60}
          data-autofocus=""
          onChange={(e) => setN(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && go()}
        />
      </div>
      {presets && (
        <div className="field" role="radiogroup" aria-label="Ξεκίνα από" style={{ marginTop: '14px' }}>
          <span className="field__label">Ξεκίνα από</span>
          {PRESETS.map((x) => (
            <label key={x.id} className="hd-preset">
              <input type="radio" name="hd-preset" checked={p === x.id} onChange={() => setP(x.id)} />
              <span>
                <b>{x.name}</b>
                <small className="muted"> {x.help}</small>
              </span>
            </label>
          ))}
        </div>
      )}
    </Dialog>
  );
}

/** Props of `DeleteDialog`: the forms and reports that use the header, and the forms that have it as the first choice. */
export interface DeleteDialogProps {
  head: DocHead;
  users: SigForm[];
  defs: SigForm[];
  reports: string[];
  onOk: () => void;
  onClose: () => void;
}

/** The deletion dialog. */
export function DeleteDialog({ head, users, defs, reports, onOk, onClose }: DeleteDialogProps) {
  const where = [
    ...users.map(formLabel),
    ...(reports.length ? ['Έντυπα: ' + reports.join(', ') + ' (γυρνούν στην «' + TODAY_NAME + '»)'] : []),
  ].join(', ');
  return (
    <Dialog
      title={'Σβήσιμο: ' + head.name}
      size="sm"
      role="alertdialog"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={onOk}>
            Σβήσε την επικεφαλίδα
          </Button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        Η επικεφαλίδα <b>{head.name}</b> θα σβηστεί
        {users.length || reports.length ? ' και θα φύγει από: ' + where + '.' : '. Δεν τη χρησιμοποιεί κανένα έγγραφο.'}
      </p>
      {defs.length > 0 && (
        <p style={{ marginBottom: 0 }}>
          Τα έγγραφα που την είχαν αρχική (<b>{defs.map(formLabel).join(', ')}</b>) γυρνούν στην «{TODAY_NAME}».
        </p>
      )}
    </Dialog>
  );
}
