// The tick list of the 7 areas of a desk (the dialogs «Πρόσκληση γραφείου…» and «Άλλαξε»).
//
// Purpose: `DeskAreaTicks`: one checkbox for each area (`DESK_AREAS`), with a small note beside it (who owns it now).
// Does NOT: hold the ticks (the dialog does) or call the api.
// Owner layer: renderer/pages/settings. Why: two dialogs show the same list.
// Covering test: test/levels-desks-screens.test.ts.
import type { DeskArea } from '../../../../../core/org';
import { DESK_AREAS } from '../../../../../core/org';
import { AREAS } from '../../model/deskView';

/** The ticks; `note(area)` is the small text beside an area ('' = none). */
export function DeskAreaTicks({
  title,
  areas,
  note,
  onToggle,
}: {
  title: string;
  areas: readonly DeskArea[];
  note: (area: DeskArea) => string;
  onToggle: (area: DeskArea) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling
    <div className="field dk__areas" role="group" aria-label={title}>
      <span className="field__label">{title}</span>
      {AREAS.map((a) => (
        <label key={a} className="dk__area">
          <input type="checkbox" checked={areas.includes(a)} onChange={() => onToggle(a)} />
          <span>{DESK_AREAS[a]}</span>
          {note(a) && <small className="dk__note">{note(a)}</small>}
        </label>
      ))}
    </div>
  );
}
