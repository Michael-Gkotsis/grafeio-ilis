// «Δικά μου πεδία…»: the window that makes and changes the own fields of the cards.
//
// Purpose: `OwnFieldsDialog`: the list of the fields (name, kind, for whom, the desk when the office has desks), «+ Νέο πεδίο»,
//   «Άλλαξε», «Απόκρυψη» / «Επαναφορά» (hidden ones in a folded part). A field of another desk is read only.
// Does NOT: write the values of a person (OwnValsDialog.tsx) or delete values: a hidden field keeps every value.
// Owner layer: renderer/features/own-fields. Why: opened from the menus of Στρατιώτες and Στελέχη and from the settings search.
// Covering test: test/levels-own-fields-ui.test.ts.
import { useState } from 'react';
import { canEdit, OWN_MAX } from '../../../../core/people/ownFields';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { deskWord, draftOf, emptyDraft, fieldCmd, fieldLines, type Draft } from '../model/view';
import { OwnFieldForm } from './OwnFieldForm';
import { useDeskNames } from './OwnBlock';
import type { OwnField } from '../../../../core/model/ownField';

/** Props of `OwnFieldsDialog`. */
export interface OwnFieldsDialogProps {
  onClose: () => void;
}

export function OwnFieldsDialog({ onClose }: OwnFieldsDialogProps) {
  const { state, run } = useStore();
  const { desk, names } = useDeskNames();
  const [edit, setEdit] = useState<{ draft: Draft; old?: OwnField } | null>(null);
  const all = state.ownFields || [];
  const shown = all.filter((f) => !f.hidden);
  const hidden = all.filter((f) => f.hidden);
  const save = async (d: Draft) => {
    if (await run(fieldCmd(d, desk, undefined), false)) setEdit(null);
  };
  const row = (f: OwnField) => {
    const { name, sub } = fieldLines(f);
    const mine = canEdit(f, desk);
    return (
      <li className="ownf__item" key={f.id}>
        <span className="ownf__name">
          <b>{name}</b> <small className="muted">{sub}</small>{' '}
          <small className="muted">{deskWord(f, desk, names)}</small>
        </span>
        {mine && !f.hidden && (
          <>
            <Button size="sm" variant="outline" onClick={() => setEdit({ draft: draftOf(f), old: f })}>
              Άλλαξε
            </Button>
            <Button size="sm" variant="ghost" onClick={() => run(fieldCmd(draftOf(f), desk, true), false)}>
              Απόκρυψη
            </Button>
          </>
        )}
        {mine && f.hidden && (
          <Button size="sm" variant="outline" onClick={() => run(fieldCmd(draftOf(f), desk), false)}>
            Επαναφορά
          </Button>
        )}
      </li>
    );
  };
  return (
    <Dialog
      title="Δικά μου πεδία"
      description="Πεδία που προσθέτεις στην καρτέλα του στρατιώτη ή του στελέχους."
      onClose={onClose}
    >
      {edit ? (
        <OwnFieldForm start={edit.draft} old={edit.old} all={all} onSave={save} onBack={() => setEdit(null)} />
      ) : (
        <div className="ownf">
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
      )}
    </Dialog>
  );
}
