// «Δικά μου πεδία…»: the window that makes and changes the own fields of the cards.
//
// Purpose: `OwnFieldsDialog`: the list of the fields in their order (▲ ▼, name, kind, for whom, the desk when the office has desks), «+ Νέο πεδίο»,
//   «Άλλαξε», «Απόκρυψη» / «Επαναφορά» (hidden ones in a folded part). A field of another desk is read only.
// Does NOT: write the values of a person (OwnValsDialog.tsx) or delete values: a hidden field keeps every value.
// Owner layer: renderer/features/own-fields. Why: opened from the menus of Στρατιώτες and Στελέχη and from the settings search.
// Covering test: test/levels-own-fields-ui.test.ts.
import { useEffect, useRef, useState } from 'react';
import { canEdit, inOrder, OWN_MAX } from '../../../../core/people/ownFields';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { deskWord, draftOf, emptyDraft, fieldCmd, fieldLines, type Draft } from '../model/view';
import { OwnFieldForm } from './OwnFieldForm';
import { useDeskNames } from '../../../entities/own-field';
import type { OwnField } from '../../../../core/model/ownField';

/** Props of `OwnFieldsDialog`. */
export interface OwnFieldsDialogProps {
  onClose: () => void;
}

/** ▲ ▼ of a field of this desk; empty for another desk's. `ends` = it is the first / the last of the list. */
function MoveButtons({ f, ends, onMove }: { f: OwnField; ends?: [boolean, boolean]; onMove: (by: -1 | 1) => void }) {
  return (
    <span className="ownf__move">
      {ends &&
        ([-1, 1] as const).map((by) => (
          <Button
            key={by}
            variant="outline"
            size="icon"
            data-move={f.id + ' ' + by}
            aria-label={`${by < 0 ? 'Πιο πάνω' : 'Πιο κάτω'}: ${f.name}`}
            disabled={ends[by < 0 ? 0 : 1]}
            why={ends[by < 0 ? 0 : 1] ? (by < 0 ? 'Είναι ήδη πρώτο' : 'Είναι ήδη τελευταίο') : undefined}
            onClick={() => onMove(by)}
          >
            {by < 0 ? '▲' : '▼'}
          </Button>
        ))}
    </span>
  );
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
  const { box, press } = useMoveFocus(state.ownFields);
  const all = inOrder(state.ownFields || []);
  const shown = all.filter((f) => !f.hidden);
  const hidden = all.filter((f) => f.hidden);
  const save = async (d: Draft) => {
    if (await run(fieldCmd(d, desk, undefined), false)) setEdit(null);
  };
  const move = (id: string, by: -1 | 1) => {
    press(id, by);
    run({ t: 'moveOwnField', id, by, desk }, false);
  };
  const row = (f: OwnField) => {
    const { name, sub } = fieldLines(f);
    const mine = canEdit(f, desk);
    return (
      <li className="ownf__item" key={f.id}>
        {!f.hidden && (
          <MoveButtons
            f={f}
            ends={mine ? [f === shown[0], f === shown[shown.length - 1]] : undefined}
            onMove={(by) => move(f.id, by)}
          />
        )}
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
  if (edit)
    return <OwnFieldForm start={edit.draft} old={edit.old} all={all} onSave={save} onBack={() => setEdit(null)} />;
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
