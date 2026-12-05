// Έντυπα › «Φτιάξ' το εδώ»: the columns of a table (the item, the heading, the width, the order) with the options of
// each column.
// Purpose: `ColsEditor`, `fieldOpts`, `colWith`.
// Does NOT: know the fields of a kind (core/reports `FIELDS`) or draw the options (ColFmt.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/reports-tables.test.ts.
import { DEF_COMBO, FIELDS, comboHead, fieldOf, type BuildCol, type RepKind } from '../../../../../shared/reports';
import { Button, Icon, Select } from '../../../../shared/ui';
import { ColOptsEditor } from './ColFmt';

/** The `<option>`s of the fields of a kind; a «Κενός πίνακας» has Α/Α, «Στήλη» and the groups «Στρατιώτη» / «Στελέχους». */
export const fieldOpts = (kind: RepKind) => {
  const opt = (f: { k: string; label: string }) => (
    <option key={f.k} value={f.k}>
      {f.label}
    </option>
  );
  if (kind !== 'blank') return FIELDS[kind].map(opt);
  // «Κενός πίνακας»: Α/Α, «Στήλη» and the data of the person of the row; of a cadre member only what a soldier does
  // not have (the common ones, e.g. the rank, work for both)
  const cad = FIELDS.blank.filter(
    (f) => FIELDS.cadre.some((x) => x.k === f.k) && !FIELDS.people.some((x) => x.k === f.k),
  );
  return [
    ...FIELDS.blank.filter((f) => f.k === 'aa' || f.k === 'col').map(opt),
    <optgroup key="gs" label="Στρατιώτη">
      {FIELDS.blank.filter((f) => f.k !== 'aa' && f.k !== 'col' && !cad.includes(f)).map(opt)}
    </optgroup>,
    <optgroup key="gc" label="Στελέχους">
      {cad.map(opt)}
    </optgroup>,
  ];
};
/** An item in a column: «Συνδυασμός» starts with the default (rank and Ο/Σ). */
export const colWith = (kind: RepKind, f: string, h: string) =>
  f === 'combo'
    ? { f, h: comboHead(kind, DEF_COMBO), o: { ...DEF_COMBO } }
    : { f, h: fieldOf(kind, f)?.head || (kind === 'blank' && h === 'Α/Α' ? '' : h), o: undefined };

/** Props of `ColsEditor`. `setCols(cols, from)`: `from` = the old column each new one comes from (-1 = a new one). */
export interface ColsEditorProps {
  kind: RepKind;
  cols: BuildCol[];
  setCols: (cols: BuildCol[], from?: number[]) => void;
  stNew?: boolean;
}

/** The list «Στήλες» of a table the app makes (up to 16), with «+ Στήλη». */
export function ColsEditor({ kind, cols, setCols, stNew }: ColsEditorProps) {
  const setCol = (i: number, x: Partial<BuildCol>) => setCols(cols.map((c, j) => (j === i ? { ...c, ...x } : c)));
  // the 2nd argument of setCols: the old column each new one comes from (for the grid of «Κενό»)
  const ix = cols.map((_, i) => i);
  const move = (i: number, by: number) => {
    const cs = [...cols];
    const j = i + by;
    if (j < 0 || j >= cs.length) return;
    [cs[i], cs[j]] = [cs[j], cs[i]];
    const from = [...ix];
    [from[i], from[j]] = [from[j], from[i]];
    setCols(cs, from);
  };
  const add = () => {
    if (kind === 'blank') {
      setCols(
        [...cols, { f: 'col', h: 'ΣΤΗΛΗ ' + (cols.filter((c) => c.f === 'col').length + 1), w: 'auto' }],
        [...ix, -1],
      );
      return;
    }
    const used = new Set(cols.map((c) => c.f));
    const f = FIELDS[kind].find((x) => !used.has(x.k) && x.k !== 'text' && x.k !== 'combo') || FIELDS[kind][0];
    setCols([...cols, { f: f.k, h: f.head, w: 'auto' }]);
  };
  return (
    <div>
      <span className="field__label">Στήλες</span>
      <ul className="rep-cols">
        {cols.map((c, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
          <li key={i}>
            <span className="rep-cols__l">{String.fromCharCode(65 + i)}</span>
            <Select
              className="ui-select"
              aria-label={'Στοιχείο στήλης ' + (i + 1)}
              value={c.f}
              onChange={(e) => {
                const { o, ...x } = colWith(kind, e.target.value, c.h);
                setCol(i, { ...x, o });
              }}
            >
              {fieldOpts(kind)}
            </Select>
            <input
              className="ui-input"
              aria-label={'Επικεφαλίδα στήλης ' + (i + 1)}
              placeholder="Επικεφαλίδα"
              value={c.h}
              onChange={(e) => setCol(i, { h: e.target.value })}
            />
            <Select
              className="ui-select rep-cols__w"
              aria-label={'Πλάτος στήλης ' + (i + 1)}
              value={c.w}
              onChange={(e) => setCol(i, { w: e.target.value as BuildCol['w'] })}
            >
              <option value="narrow">Στενή</option>
              <option value="auto">Κανονική</option>
              <option value="wide">Φαρδιά</option>
            </Select>
            <span className="rep-cols__mv">
              <Button size="icon" variant="ghost" aria-label="Πάνω" disabled={i === 0} onClick={() => move(i, -1)}>
                {Icon.up}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Κάτω"
                disabled={i === cols.length - 1}
                onClick={() => move(i, 1)}
              >
                {Icon.down}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Βγάλε τη στήλη"
                disabled={cols.length < 2}
                why="Χρειάζεται τουλάχιστον μία στήλη"
                onClick={() =>
                  setCols(
                    cols.filter((_, j) => j !== i),
                    ix.filter((j) => j !== i),
                  )
                }
              >
                {Icon.x}
              </Button>
            </span>
            {c.f === 'text' && (
              <input
                className="ui-input rep-cols__txt"
                aria-label="Κείμενο σε κάθε γραμμή"
                placeholder="Κείμενο σε κάθε γραμμή"
                value={c.text || ''}
                onChange={(e) => setCol(i, { text: e.target.value })}
              />
            )}
            <ColOptsEditor kind={kind} c={c} stNew={stNew} set={(o, h) => setCol(i, { o, h })} />
          </li>
        ))}
      </ul>
      <Button size="sm" variant="outline" disabled={cols.length >= 16} why="Ως 16 στήλες" onClick={add}>
        + Στήλη
      </Button>
    </div>
  );
}
