// The right column of the editor: the selected piece.
//
// Purpose: `SidePanel` shows its name, the size fields, «Στρίψε 90°», «Αντίγραφο», «Σειρά από…», «Σβήσε» and the part
//   of the page (`panel`). With nothing selected it shows the page's `empty`.
// Does NOT: change the plan (the actions of useEditorActions.ts do).
// Owner layer: renderer/shared/ui. Covering test: test/plan-editor.test.ts.
import { useState, type ReactNode } from 'react';
import type { RowDir } from '../../../../core/plan/edit';
import { wallSize } from '../../../../core/plan/geometry';
import type { PieceDef, PlanItem } from '../../../../core/plan/types';
import { Button } from '../Button';
import { Select } from '../Select';
import { PanelField } from './fields';
import type { PlanLook } from './shapes';
import type { EditorActions } from './useEditorActions';

/** Props of `SidePanel`. */
export interface SidePanelProps<I extends PlanItem> {
  item: I | undefined;
  defs: readonly PieceDef[];
  look?: Readonly<Record<string, PlanLook>>;
  name: string;
  actions: EditorActions<I>;
  panel?: (item: I) => ReactNode;
  /** The page's fields above the size fields (a number, a kind). */
  lead?: (item: I) => ReactNode;
  /** The page's fields below the size fields. */
  fields?: (item: I) => ReactNode;
  empty?: ReactNode;
}

// «Σειρά από…»: how many more, to which side, how far apart.
function RowForm({ onPut }: { onPut: (n: number, dir: RowDir, gap: number) => void }) {
  const [count, setCount] = useState('3');
  const [dir, setDir] = useState<RowDir>('down');
  const [gap, setGap] = useState('30');
  const number = (text: string) => Math.max(0, Math.floor(Number(text) || 0));
  return (
    <div className="planed__row">
      <label className="planed__field">
        <span className="field__label">Πόσα ακόμα</span>
        <input className="ui-input" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
      </label>
      <div className="planed__field">
        <span className="field__label">Προς</span>
        <Select value={dir} onChange={(e) => setDir(e.target.value as RowDir)} aria-label="Προς">
          <option value="down">Κάτω</option>
          <option value="right">Δεξιά</option>
          <option value="up">Πάνω</option>
          <option value="left">Αριστερά</option>
        </Select>
      </div>
      <label className="planed__field">
        <span className="field__label">Απόσταση</span>
        <span className="planed__value">
          <input className="ui-input" inputMode="numeric" value={gap} onChange={(e) => setGap(e.target.value)} />
          <span className="planed__unit">εκ.</span>
        </span>
      </label>
      <Button disabled={!number(count)} why="Λείπει: Πόσα" onClick={() => onPut(number(count), dir, number(gap))}>
        Βάλε
      </Button>
    </div>
  );
}

function Sizes<I extends PlanItem>({ item, defs, look, actions }: SidePanelProps<I> & { item: I }) {
  const def = defs.find((d) => d.k === item.k);
  const size = wallSize(item);
  const cm = (text: string, put: (v: number) => boolean) => {
    const v = Number(text.replace(',', '.'));
    return text !== '' && Number.isFinite(v) && put(v);
  };
  return (
    <>
      {!def?.part && (def?.named || def?.area || look?.[item.k] === undefined) && (
        <PanelField label="Όνομα" name="label" value={item.label ?? ''} onCommit={actions.rename} />
      )}
      <PanelField
        label="Μήκος"
        unit="εκ."
        value={String(size.len)}
        onCommit={(t) => cm(t, (v) => actions.resize(v, size.depth))}
      />
      {!def?.wall && !def?.part && (
        <PanelField
          label="Πλάτος"
          unit="εκ."
          value={String(size.depth)}
          onCommit={(t) => cm(t, (v) => actions.resize(size.len, v))}
        />
      )}
    </>
  );
}

/** The selected piece, or the page's text for none. */
export function SidePanel<I extends PlanItem>(p: SidePanelProps<I>) {
  const [row, setRow] = useState<string | null>(null);
  const { item, actions } = p;
  if (!item) return <div className="planed__side">{p.empty}</div>;
  return (
    <div className="planed__side">
      <h2 className="planed__title">{p.name}</h2>
      <div className="planed__fields" key={item.id}>
        {p.lead?.(item)}
        <Sizes {...p} item={item} />
        {p.fields?.(item)}
      </div>
      <div className="planed__acts">
        <Button variant="outline" size="sm" onClick={actions.turn}>
          Στρίψε 90°
        </Button>
        <Button variant="outline" size="sm" onClick={actions.copy}>
          Αντίγραφο
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={row === item.id}
          onClick={() => setRow(row === item.id ? null : item.id)}
        >
          Σειρά από…
        </Button>
        <Button variant="destructive" size="sm" onClick={actions.drop}>
          Σβήσε
        </Button>
      </div>
      {row === item.id && <RowForm onPut={actions.row} />}
      {p.panel?.(item)}
    </div>
  );
}
