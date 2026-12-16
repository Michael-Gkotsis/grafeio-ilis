// The panel of a part of the back page: the one that belongs to the row that was pressed.
// Purpose: `BackPanel` picks the panel by the id of the row: officers, vehicles, an own part, or a few words for a part that has no choice.
// Does NOT: save (each panel does) or draw the list.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): the parts of the page are rows, a row opens its panel.
// Covering test: test/pc6c-parts-screen.test.ts.
import { HK_SECTIONS } from '../../../../../shared/domain';
import { useStore } from '../../../../shared/model';
import { BACK_ROWS, rowSource } from '../../model/backView';
import type { BackEdit } from '../../model/useBackEdit';
import type { useHkaiSections } from '../../model/useHkaiSections';
import { OffPanel } from './OffPanel';
import { PartPanel } from './PartPanel';
import { VehPanel } from './VehPanel';

/** The words a part with no choice shows: what it writes and why it cannot be closed (or where it is closed). */
function PlainPanel({ id }: { id: string }) {
  const { state } = useStore();
  const row = BACK_ROWS.find((r) => r.id === id);
  const help = HK_SECTIONS.find((x) => x[0] === row?.sw)?.[2];
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">{row?.title}</h3>
      <p className="note">{rowSource(id, state.settings)}</p>
      {help && <p className="note">{help}</p>}
      {id === 'nco' && (
        <p className="note">Οι υπαξιωματικοί υπηρεσίας γράφονται όπως τους ορίζεις στις υπηρεσίες των στελεχών.</p>
      )}
    </div>
  );
}

/** The panel of row `id`. */
export function BackPanel(props: {
  id: string;
  edit: BackEdit;
  sec: ReturnType<typeof useHkaiSections>;
  onGone: () => void;
}) {
  const { id, edit, sec, onGone } = props;
  const own = edit.parts.find((p) => p.id === id);
  if (own) return <PartPanel key={own.id} part={own} edit={edit} onGone={onGone} />;
  if (id === 'off') return <OffPanel edit={edit} />;
  if (id === 'veh') return <VehPanel sec={sec} />;
  return <PlainPanel id={id} />;
}
