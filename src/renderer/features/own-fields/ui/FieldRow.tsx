// One line of «Δικά μου πεδία…»: ▲ ▼, the name and kind of a field, «Άλλαξε», «Απόκρυψη» / «Επαναφορά».
//
// Purpose: `FieldRow`. A field of another desk is read only.
// Does NOT: run a command itself (OwnFieldsDialog.tsx does).
// Owner layer: renderer/features/own-fields. Why: the window is at its size limit.
// Covering test: test/levels-own-fields-ui.test.ts.
import type { OwnField } from '../../../../core/model/ownField';
import { canEdit } from '../../../../core/people/ownFields';
import { Button } from '../../../shared/ui';
import { deskWord, fieldLines } from '../model/view';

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

/** Props of `FieldRow`. */
export interface FieldRowProps {
  f: OwnField;
  /** The fields that are not hidden, in order: ▲ ▼ stop at its ends. */
  shown: OwnField[];
  desk: string;
  names: Parameters<typeof deskWord>[2];
  onMove: (by: -1 | 1) => void;
  onEdit: () => void;
  onHide: () => void;
  onRestore: () => void;
}

export function FieldRow({ f, shown, desk, names, onMove, onEdit, onHide, onRestore }: FieldRowProps) {
  const { name, sub } = fieldLines(f);
  const mine = canEdit(f, desk);
  return (
    <li className="ownf__item">
      {!f.hidden && (
        <MoveButtons f={f} ends={mine ? [f === shown[0], f === shown[shown.length - 1]] : undefined} onMove={onMove} />
      )}
      <span className="ownf__name">
        <b>{name}</b> <small className="muted">{sub}</small> <small className="muted">{deskWord(f, desk, names)}</small>
      </span>
      {mine && !f.hidden && (
        <>
          <Button size="sm" variant="outline" onClick={onEdit}>
            Άλλαξε
          </Button>
          <Button size="sm" variant="ghost" onClick={onHide}>
            Απόκρυψη
          </Button>
        </>
      )}
      {mine && f.hidden && (
        <Button size="sm" variant="outline" onClick={onRestore}>
          Επαναφορά
        </Button>
      )}
    </li>
  );
}
