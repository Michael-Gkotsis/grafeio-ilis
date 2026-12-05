// Έντυπα › «Διάταξη πινάκων» (Michael, 24/10): every table of the form (people tables and value tables) is a box
// with its name, in bands (rows). The user drags a box onto another one (left or right edge = next to it, upper or
// lower half = above or below it), or picks a box and uses the arrows or the list «Θέση».
// Purpose: `BandsPanel`, `BoxItem`.
// Does NOT: hold the rules of the bands (core/reports/bands.ts) or draw the paper (the preview is drawn from Excel,
//   so the drag is done here with plain HTML5 drag and drop, no library).
// Owner layer: renderer/pages/reports. Why: moved from screens/repBands.ts; htm became TSX with the same markup.
// Covering test: test/report-bands.test.ts, test/rep-page.test.ts.
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { bandIndex, canStep, dropAt, put, step, type Bands, type Step } from '../../../../shared/repBands';
import { cx } from '../../../shared/lib/cx';
import { Button, Select } from '../../../shared/ui';

/** One box of the panel: the id of a table (or `MAIN`) and the name the box shows. */
export interface BoxItem {
  id: string;
  name: string;
}

/** Props of `BandsPanel`: the tables, their bands and the way to save new bands. */
export interface BandsPanelProps {
  items: BoxItem[];
  bands: Bands;
  set: (bands: Bands) => void;
}

type DropHow = ReturnType<typeof dropAt>;

const DROP: Record<DropHow, string> = {
  left: 'is-drop-left',
  beside: 'is-drop-right',
  above: 'is-drop-above',
  below: 'is-drop-below',
};
// where the table is now, as a value of the list «Θέση»: first, below another one, or next to another one
const whereVal = (bands: Bands, id: string): string => {
  const bi = bandIndex(bands, id);
  if (bi < 0) return 'first';
  const b = bands[bi];
  if (b.length > 1) {
    const j = b.indexOf(id);
    return 'beside:' + (j ? b[j - 1] : b[1]);
  }
  return bi ? 'below:' + bands[bi - 1][0] : 'first';
};
const applyWhere = (bands: Bands, id: string, v: string): Bands =>
  v === 'first'
    ? put(bands, id, { first: true })
    : put(bands, id, { id: v.slice(v.indexOf(':') + 1), how: v.startsWith('below:') ? 'below' : 'beside' });
const KEY_STEP: Record<string, Step> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const ARROWS: [Step, string, string][] = [
  ['up', '↑', 'Πάνω'],
  ['down', '↓', 'Κάτω'],
  ['left', '←', 'Αριστερά'],
  ['right', '→', 'Δεξιά'],
];

/** The panel «Διάταξη»: the boxes in their bands, the four arrows and the list «Θέση» of the chosen box. */
export function BandsPanel({ items, bands, set }: BandsPanelProps) {
  const [sel, setSel] = useState<string>('');
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; how: DropHow } | null>(null);
  const name = (id: string) => items.find((x) => x.id === id)?.name || '';
  const cur = items.some((x) => x.id === sel) ? sel : (items[0]?.id ?? '');
  const end = () => {
    setDrag(null);
    setOver(null);
  };
  const go = (id: string, d: Step) => {
    set(step(bands, id, d));
    setSel(id);
  };
  const where = whereVal(bands, cur);
  return (
    <section className="rep-bands" aria-label="Διάταξη πινάκων">
      <b
        className="rep-bands__lbl"
        data-tip="Σύρε ένα κουτί πάνω σε άλλο: στην αριστερή ή δεξιά άκρη μπαίνει δίπλα του, στο πάνω ή κάτω μισό πάνω ή κάτω από αυτό. Ή διάλεξε ένα κουτί και χρησιμοποίησε τα βελάκια ή τη «Θέση»."
      >
        Διάταξη
      </b>
      <div className="rep-bands__rows">
        {bands.map((b, bi) => (
          // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
          // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
          <div key={bi} className="rep-bands__row" role="group" aria-label={'Ζώνη ' + (bi + 1)}>
            {b.map((id) => (
              // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
              <div
                key={id}
                role="button"
                tabIndex={0}
                draggable="true"
                data-id={id}
                aria-pressed={id === cur}
                aria-label={'Πίνακας ' + name(id)}
                className={cx(
                  'rep-box',
                  id === cur && 'is-sel',
                  drag === id && 'is-drag',
                  over?.id === id && drag !== id && DROP[over.how],
                )}
                onClick={() => setSel(id)}
                onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
                  const k = KEY_STEP[e.key];
                  if (e.altKey && k) {
                    e.preventDefault();
                    go(id, k);
                  }
                }}
                onDragStart={(e: DragEvent<HTMLDivElement>) => {
                  setDrag(id);
                  setSel(id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', id);
                }}
                onDragEnd={end}
                onDragOver={(e: DragEvent<HTMLDivElement>) => {
                  if (!drag || drag === id) return;
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  const how = dropAt(
                    (e.clientX - r.left) / Math.max(1, r.width),
                    (e.clientY - r.top) / Math.max(1, r.height),
                  );
                  if (over?.id !== id || over.how !== how) setOver({ id, how });
                }}
                onDragLeave={(e: DragEvent<HTMLDivElement>) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                    setOver((o) => (o?.id === id ? null : o));
                }}
                onDrop={(e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  if (drag && over && drag !== over.id) set(put(bands, drag, { id: over.id, how: over.how }));
                  end();
                }}
              >
                {name(id)}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="rep-bands__ctl">
        <span className="rep-bands__arr">
          {ARROWS.map(([d, ch, lbl]) => (
            <Button
              key={d}
              size="icon"
              variant="ghost"
              aria-label={lbl}
              data-tip={lbl + ' (Alt+' + ch + ' στο κουτί)'}
              disabled={!canStep(bands, cur, d)}
              onClick={() => go(cur, d)}
            >
              {ch}
            </Button>
          ))}
        </span>
        <Select
          className="ui-select rep-bands__where"
          aria-label={'Θέση του πίνακα ' + name(cur)}
          value={where}
          onChange={(e) => set(applyWhere(bands, cur, e.target.value))}
        >
          <option value="first">Πρώτος (στην κορυφή)</option>
          {items
            .filter((x) => x.id !== cur)
            .map((x) => (
              <optgroup key={x.id} label={x.name}>
                <option value={'below:' + x.id}>
                  {'Κάτω από '}
                  {x.name}
                </option>
                <option value={'beside:' + x.id}>
                  {'Δίπλα σε '}
                  {x.name}
                </option>
              </optgroup>
            ))}
        </Select>
      </div>
    </section>
  );
}
