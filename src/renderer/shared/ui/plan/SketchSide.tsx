// The right column of the editor of a sketch: a line or a loose piece, with no sizes in cm.
//
// Purpose: `SketchSide` shows the name, the switch «Κλειστή» of a line and the buttons of the selected piece.
// Does NOT: change the plan (the actions of useEditorActions.ts do). The page's own fields come by `lead`, `fields` and
//   `panel`.
// Owner layer: renderer/shared/ui. Covering test: test/plan-sketch.test.ts.
import type { PlanItem } from '../../../../core/plan/types';
import { Button } from '../Button';
import { Switch } from '../Switch';
import { PanelField } from './fields';
import type { SidePanelProps } from './sideProps';

function ClosedSwitch<I extends PlanItem>({ item, actions }: SidePanelProps<I> & { item: I }) {
  const few = !item.closed && (item.pts?.length ?? 0) < 3;
  return (
    <div className="planed__field">
      <span className="field__label">Κλειστή</span>
      <Switch
        label="Κλειστή"
        checked={!!item.closed}
        disabled={few}
        tip={few ? 'Θέλει 3 σημεία.' : undefined}
        onChange={actions.close}
      />
    </div>
  );
}

function Acts<I extends PlanItem>({ item, actions, point, defs }: SidePanelProps<I> & { item: I }) {
  const round = defs.find((d) => d.k === item.k)?.round;
  return (
    <div className="planed__acts">
      {!item.pts && !round && (
        <Button variant="outline" size="sm" onClick={actions.turn}>
          Στρίψε 90°
        </Button>
      )}
      {item.pts && point != null && (
        <Button variant="outline" size="sm" onClick={actions.dropPoint}>
          Σβήσε το σημείο
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={actions.copy}>
        Αντίγραφο
      </Button>
      <Button variant="destructive" size="sm" onClick={actions.drop}>
        {item.pts ? 'Σβήσε όλη τη γραμμή' : 'Σβήσε'}
      </Button>
    </div>
  );
}

/** The selected piece of a sketch. */
export function SketchSide<I extends PlanItem>(p: SidePanelProps<I> & { item: I }) {
  const { item, actions } = p;
  const def = p.defs.find((d) => d.k === item.k);
  const named = def?.named || p.look?.[item.k] === undefined;
  return (
    <div className="planed__side">
      <h2 className="planed__title">{p.name}</h2>
      {item.pts && <p className="planed__count">{item.pts.length} σημεία</p>}
      <div className="planed__fields" key={item.id}>
        {p.lead?.(item)}
        {named && (
          <PanelField
            label={p.nameLabel?.(item) ?? 'Όνομα'}
            name="label"
            value={item.label ?? ''}
            onCommit={actions.rename}
          />
        )}
        {p.fields?.(item)}
        {item.pts && !def?.open && <ClosedSwitch {...p} />}
      </div>
      {item.pts && (
        <p className="planed__hint">
          Σύρε ένα σημείο για να αλλάξεις τη γραμμή. Πάτα ένα μικρό κυκλάκι για νέο σημείο.
        </p>
      )}
      <Acts {...p} />
      {p.panel?.(item)}
    </div>
  );
}
