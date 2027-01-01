// «Δικά μου πεδία» of one card: the window that changes the values of ONE person.
//
// Purpose: `OwnValsDialog`: an input for each own field of this desk by its type, the fields of another desk as read-only
//   text, and ONE `setOwnVals` command = one undo (also with the new choices).
// Does NOT: make or change a field (OwnFieldsDialog.tsx) or show the block of the card (OwnBlock.tsx).
// Owner layer: renderer/features/own-fields.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-types-ui.test.ts.
import { useState } from 'react';
import { deskNoun } from '../../../../core/org/officeWord';
import { ownValue, typeOf } from '../../../../core/people/ownFields';
import { useCapsInput, useStore } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';
import { addChoice, valsCmd, type ValueRow } from '../model/view';
import { ValueInput } from './ValueInput';

/** Props of `OwnValsDialog`. `personKey` = 'p:12' / 'c:abc'. */
export interface OwnValsDialogProps {
  title: string;
  personKey: string;
  rows: ValueRow[];
  desks: Readonly<Record<string, string>> | null;
  onClose: () => void;
}

/** The draft with the choices still in the «new» boxes ticked: typed text is never dropped without a word. */
function withTyped(rows: ValueRow[], draft: Record<string, string>, typed: Record<string, string>) {
  const next = { ...draft };
  for (const { f } of rows) {
    const text = typed[f.id]?.trim();
    if (!text) continue;
    const put = addChoice(f, next[f.id] || '', text);
    if ('error' in put) return put;
    next[f.id] = put.value;
  }
  return { draft: next };
}

const wide = (r: ValueRow): string => (typeOf(r.f) === 'long' || typeOf(r.f) === 'many' ? 'field ownf__wide' : 'field');

export function OwnValsDialog({ title, personKey, rows, desks, onClose }: OwnValsDialogProps) {
  const { run } = useStore();
  const toast = useToast();
  const caps = useCapsInput();
  const [start] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.f.id, ownValue(r.f, personKey)])),
  );
  const [draft, setDraft] = useState(start);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const save = async () => {
    const all = withTyped(rows, draft, typed);
    if ('error' in all) return toast({ text: all.error, tone: 'bad' });
    const cmd = valsCmd(rows, personKey, all.draft);
    if (!cmd || (await run(cmd, false))) onClose();
  };
  return (
    <Dialog
      title={'Δικά μου πεδία: ' + title}
      onClose={onClose}
      dirty={valsCmd(rows, personKey, draft) !== null || Object.values(typed).some((t) => t.trim())}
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
      <div className="ownf__grid">
        {rows.map((r) => (
          <div className={wide(r)} key={r.f.id}>
            {r.mine ? (
              <ValueInput
                f={r.f}
                value={draft[r.f.id] ?? ''}
                stored={start[r.f.id] ?? ''}
                typed={typed[r.f.id] ?? ''}
                caps={caps}
                onChange={(v) => setDraft((d) => ({ ...d, [r.f.id]: v }))}
                onType={(v) => setTyped((d) => ({ ...d, [r.f.id]: v }))}
              />
            ) : (
              <>
                <span className="field__label">{r.f.name}</span>
                <span className="ownf__ro">
                  {r.text || '—'}
                  {desks && <small> (το αλλάζει το {deskNoun(desks[r.f.desk] || r.f.desk)})</small>}
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </Dialog>
  );
}
