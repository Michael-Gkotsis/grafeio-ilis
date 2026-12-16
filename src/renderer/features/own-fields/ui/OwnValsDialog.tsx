// «Δικά μου πεδία» of one card: the window that changes the values of ONE person.
//
// Purpose: `OwnValsDialog`: a field for each own field of this desk (text, date, yes/no, list), the fields of another desk as
//   read-only text, and ONE `setOwnVals` command = one undo.
// Does NOT: make or change a field (OwnFieldsDialog.tsx) or show the block of the card (OwnBlock.tsx).
// Owner layer: renderer/features/own-fields.
// Covering test: test/levels-own-fields-ui.test.ts.
import { useState } from 'react';
import { ownValue } from '../../../../core/people/ownFields';
import { useCapsInput, useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Select, Switch } from '../../../shared/ui';
import { valsCmd, type ValueRow } from '../model/view';

/** Props of `OwnValsDialog`. `personKey` = 'p:12' / 'c:abc'. */
export interface OwnValsDialogProps {
  title: string;
  personKey: string;
  rows: ValueRow[];
  desks: Readonly<Record<string, string>> | null;
  onClose: () => void;
}

function input(r: ValueRow, v: string, set: (v: string) => void, caps: ReturnType<typeof useCapsInput>) {
  const { f } = r;
  if (f.kind === 'yes')
    return (
      <Switch label={f.name} checked={v === '1'} onChange={(on) => set(on ? '1' : '')}>
        {v === '1' ? 'Ναι' : '—'}
      </Switch>
    );
  if (f.kind === 'date')
    return <DateField aria-label={f.name} clearable={true} value={v} onChange={(e) => set(e.target.value)} />;
  if (f.kind === 'list') {
    const old = v && !(f.items || []).includes(v) ? v : '';
    return (
      <Select aria-label={f.name} value={v} onChange={(e) => set(e.target.value)}>
        <option value="">—</option>
        {old && <option value={old}>{old} (παλιό)</option>}
        {(f.items || []).map((i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </Select>
    );
  }
  return (
    <input className="ui-input" aria-label={f.name} maxLength={120} value={v} onChange={(e) => set(caps.text(e))} />
  );
}

export function OwnValsDialog({ title, personKey, rows, desks, onClose }: OwnValsDialogProps) {
  const { run } = useStore();
  const caps = useCapsInput();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.f.id, ownValue(r.f, personKey)])),
  );
  const cmd = valsCmd(rows, personKey, draft);
  const save = async () => {
    if (!cmd) return onClose();
    if (await run(cmd, false)) onClose();
  };
  return (
    <Dialog
      title={'Δικά μου πεδία: ' + title}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="default" onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="ownf">
        {rows.map((r) => (
          <div className="field" key={r.f.id}>
            <span className="field__label">{r.f.name}</span>
            {r.mine ? (
              input(r, draft[r.f.id] ?? '', (v) => setDraft({ ...draft, [r.f.id]: v }), caps)
            ) : (
              <span className="ownf__ro">
                {r.text || '—'}
                {desks && <small> (το αλλάζει το {desks[r.f.desk] || r.f.desk})</small>}
              </span>
            )}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
