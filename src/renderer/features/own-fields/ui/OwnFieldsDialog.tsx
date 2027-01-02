// «Δικά μου πεδία…»: the window that makes and changes the own fields of the cards.
//
// Purpose: `OwnFieldsDialog`: the list of the fields in their order (▲ ▼, name, kind, for whom, the desk when the office has desks), «+ Νέο πεδίο»,
//   «Άλλαξε», «Απόκρυψη» / «Επαναφορά» (hidden ones in a folded part). A field of another desk is read only.
// Does NOT: write the values of a person (OwnValsDialog.tsx) or delete values: a hidden field keeps every value.
// Owner layer: renderer/features/own-fields. Why: opened from the menus of Στρατιώτες and Στελέχη and from the settings search.
// Covering test: test/levels-own-fields-ui.test.ts.
import { useEffect, useRef, useState } from 'react';
import { servicesAsking } from '../../../../core/duty/needRule';
import { inOrder, OWN_MAX } from '../../../../core/people/ownFields';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { draftOf, emptyDraft, fieldCmd, type Draft } from '../model/view';
import { FieldRow } from './FieldRow';
import { HideAskDialog } from './HideAskDialog';
import { OwnFieldForm } from './OwnFieldForm';
import { useDeskNames } from '../../../entities/own-field';
import type { OwnField } from '../../../../core/model/ownField';

/** Props of `OwnFieldsDialog`. */
export interface OwnFieldsDialogProps {
  onClose: () => void;
}

/** After a move the focus stays on the pressed button, or on the other one when the field came to an end. */
function useMoveFocus(fields: unknown) {
  const box = useRef<HTMLDivElement>(null);
  const pressed = useRef<[string, -1 | 1] | null>(null);
  useEffect(() => {
    if (!pressed.current) return;
    const [id, by] = pressed.current;
    pressed.current = null;
    const find = (to: number) => box.current?.querySelector<HTMLButtonElement>(`[data-move="${id} ${to}"]`);
    const same = find(by);
    (same?.disabled ? find(-by) : same)?.focus();
  }, [fields]);
  return { box, press: (id: string, by: -1 | 1) => (pressed.current = [id, by]) };
}

export function OwnFieldsDialog({ onClose }: OwnFieldsDialogProps) {
  const { state, run } = useStore();
  const { desk, names } = useDeskNames();
  const [edit, setEdit] = useState<{ draft: Draft; old?: OwnField } | null>(null);
  const [ask, setAsk] = useState<OwnField | null>(null);
  const { box, press } = useMoveFocus(state.ownFields);
  const all = inOrder(state.ownFields || []);
  const shown = all.filter((f) => !f.hidden);
  const hidden = all.filter((f) => f.hidden);
  const save = async (d: Draft) => {
    if (await run(fieldCmd(d, desk, undefined), false)) setEdit(null);
  };
  const hide = (f: OwnField) => run(fieldCmd(draftOf(f), desk, true), false);
  // a service that asks for the field goes on asking for it: say which, before
  const askHide = (f: OwnField) => (servicesAsking(state, f.id).length ? setAsk(f) : hide(f));
  const move = (id: string, by: -1 | 1) => {
    press(id, by);
    run({ t: 'moveOwnField', id, by, desk }, false);
  };
  const row = (f: OwnField) => (
    <FieldRow
      key={f.id}
      f={f}
      shown={shown}
      desk={desk}
      names={names}
      onMove={(by) => move(f.id, by)}
      onEdit={() => setEdit({ draft: draftOf(f, state), old: f })}
      onHide={() => askHide(f)}
      onRestore={() => run(fieldCmd(draftOf(f), desk), false)}
    />
  );
  if (edit)
    return <OwnFieldForm start={edit.draft} old={edit.old} all={all} onSave={save} onBack={() => setEdit(null)} />;
  if (ask)
    return (
      <HideAskDialog
        f={ask}
        services={servicesAsking(state, ask.id)}
        onHide={() => {
          hide(ask);
          setAsk(null);
        }}
        onClose={() => setAsk(null)}
      />
    );
  return (
    <Dialog
      title="Δικά μου πεδία"
      description="Πεδία που προσθέτεις στην καρτέλα του στρατιώτη ή του στελέχους."
      onClose={onClose}
    >
      <div className="ownf" ref={box}>
        {!shown.length && <div className="empty">Δεν έχεις φτιάξει δικά σου πεδία ακόμα.</div>}
        <ul className="ownf__list">{shown.map(row)}</ul>
        <Button
          variant="outline"
          disabled={all.length >= OWN_MAX.fields}
          why={`Έως ${OWN_MAX.fields} πεδία`}
          onClick={() => setEdit({ draft: emptyDraft() })}
        >
          + Νέο πεδίο
        </Button>
        {hidden.length > 0 && (
          <details className="ownf__hidden">
            <summary>Κρυμμένα ({hidden.length})</summary>
            <ul className="ownf__list">{hidden.map(row)}</ul>
          </details>
        )}
      </div>
    </Dialog>
  );
}
