// One condition: column, operator, value and «×».
//
// Purpose: `CondLine`.
// Does NOT: turn the line into a condition (model/conds.ts).
// Owner layer: renderer/features/table-conds. Why: «Αναλύσεις» and Έντυπα write conditions with the same line.
// Covering test: test/tableview-setup.test.ts.
import { useState } from 'react';
import { MAN_COL, type ColDef, type Cond, type TableDef } from '../../../../core/tableview';
import { normGreek } from '../../../../core/lib/text';
import { useStore } from '../../../shared/model';
import { DateField, Select } from '../../../shared/ui';
import { BLANK, type Draft, type FilterKind, menWords, opsFor, valuesOf } from '../model/conds';

/** Props of `CondLine`. */
export interface CondLineProps {
  line: Draft;
  cols: ColDef[];
  kind: FilterKind;
  /** The day whose groups name the values. */
  day: string;
  /** The stored name of a column that does not exist here any more. */
  gone?: string;
  /** The table: the values of a column of a thing come from its records. */
  def: TableDef;
  /** null = take the line out. */
  onChange: (line: Draft | null) => void;
}

interface ValuesProps {
  line: Draft;
  day: string;
  def: TableDef;
  onChange: (v: string[]) => void;
}

/** Several values of a text column, each with its count; a press on the field opens the boxes. Soldiers have a search. */
function Values({ line, day, def, onChange }: ValuesProps) {
  const { state, today } = useStore();
  const [open, setOpen] = useState(false);
  const options = valuesOf(state, def, line.f, day || today);
  const picked = Array.isArray(line.v) ? line.v : [];
  const men = line.f === MAN_COL;
  const [find, setFind] = useState('');
  const listed = men && find ? options.filter((o) => normGreek(o.label).includes(normGreek(find))) : options;
  // why not the names of the soldiers: there can be a hundred
  const words = men
    ? menWords(state, picked)
    : options
        .filter((o) => picked.includes(o.id))
        .map((o) => o.label)
        .join(', ');
  return (
    <div className="tv__values">
      <button type="button" className="ui-input tv__values-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {words || 'Διάλεξε…'}
      </button>
      {open && men && (
        <input
          type="search"
          className="ui-input tv__values-find"
          aria-label="Αναζήτηση στρατιώτη"
          placeholder="Αναζήτηση…"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
      )}
      {open && (
        <ul className="tv__clist tv__values-list">
          {listed.map((o) => (
            <li key={o.id}>
              <label className="tv__tick">
                <input
                  type="checkbox"
                  checked={picked.includes(o.id)}
                  onChange={(e) => onChange(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))}
                />
                <span>{o.label}</span>
                {!men && <span className="tv__chip-n">{o.n}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ValueProps extends Omit<ValuesProps, 'onChange'> {
  col: ColDef;
  onChange: (l: Draft) => void;
}

function Value({ line, col, day, def, onChange }: ValueProps) {
  const set = (v: Draft['v']) => onChange({ ...line, v });
  if (line.op === 'is' || line.op === 'not') return <Values line={line} day={day} def={def} onChange={set} />;
  if (line.op !== 'min' && line.op !== 'max') return null;
  const text = typeof line.v === 'string' ? line.v : '';
  if (col.date) return <DateField aria-label="Τιμή" value={text} clearable onChange={(e) => set(e.target.value)} />;
  return (
    <input
      type="number"
      className="ui-input tv__value"
      aria-label="Τιμή"
      value={text}
      onChange={(e) => set(e.target.value)}
    />
  );
}

/** The line. */
export function CondLine({ line, cols, kind, day, def, gone, onChange }: CondLineProps) {
  const col = cols.find((c) => c.id === line.f);
  const ops = col ? opsFor(col, kind) : [];
  return (
    <div className="tv__cond" data-kind={kind} data-f={col?.id}>
      <Select
        aria-label="Στήλη του όρου"
        className="ui-select tv__cond-col"
        value={col?.id ?? (gone ? line.f : '')}
        search
        onChange={(e) => {
          const next = cols.find((c) => c.id === e.target.value);
          onChange(next ? { f: next.id, op: opsFor(next, kind)[0].id, v: '' } : BLANK);
        }}
      >
        <option value="">Διάλεξε στήλη…</option>
        {!col && gone && <option value={line.f}>{gone} (δεν υπάρχει πια)</option>}
        {cols.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <button type="button" className="tv__x" aria-label="Βγάλε τον όρο" onClick={() => onChange(null)}>
        ×
      </button>
      {col && (
        <div className="tv__cond-more">
          <Select
            aria-label="Πώς συγκρίνει"
            value={line.op}
            onChange={(e) => onChange({ ...line, op: e.target.value as Cond['op'], v: '' })}
          >
            {ops.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
          <Value line={line} col={col} day={day} def={def} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
